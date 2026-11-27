import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Flag, MessageSquare, Send, ShieldAlert } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import {
  clampString,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import { MAX_LENGTHS, type ConversationItem, type MessageItem } from '../types';

export const MessagesView: React.FC<{
  initialRecipient?: { id: string; name: string } | null;
}> = ({ initialRecipient }) => {
  const { firebaseUser, account } = useAuth();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedConv, setSelectedConv] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState('');

  const ensureConversationWith = useCallback(
    async (recipientId: string, recipientName: string) => {
      if (!firebaseUser || !account || recipientId === firebaseUser.uid) return;
      const sorted = [firebaseUser.uid, recipientId].sort();
      const convId = makeSafeDocId(sorted[0], sorted[1]);
      const isA = sorted[0] === firebaseUser.uid;
      try {
        await setDoc(
          doc(db, 'conversations', convId),
          {
            participantA: sorted[0],
            participantB: sorted[1],
            participantAName: isA
              ? clampString(account.fullName, 120)
              : clampString(recipientName, 120),
            participantBName: isA
              ? clampString(recipientName, 120)
              : clampString(account.fullName, 120),
            lastMessage: '',
            blockedBy: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
      }
    },
    [firebaseUser, account]
  );

  useEffect(() => {
    if (initialRecipient) {
      void ensureConversationWith(initialRecipient.id, initialRecipient.name);
    }
  }, [initialRecipient, ensureConversationWith]);

  // Real-time conversations list
  useEffect(() => {
    if (!firebaseUser) return;
    const qA = query(
      collection(db, 'conversations'),
      where('participantA', '==', firebaseUser.uid)
    );
    const qB = query(
      collection(db, 'conversations'),
      where('participantB', '==', firebaseUser.uid)
    );

    let listA: ConversationItem[] = [];
    let listB: ConversationItem[] = [];

    const mergeAndSet = () => {
      const map = new Map<string, ConversationItem>();
      [...listA, ...listB].forEach((c) => {
        if (c.id) map.set(c.id, c);
      });
      const merged = Array.from(map.values()).sort((a, b) => {
        const tA = (a.updatedAt as { seconds?: number })?.seconds || 0;
        const tB = (b.updatedAt as { seconds?: number })?.seconds || 0;
        return tB - tA;
      });
      setConversations(merged);
      if (merged.length > 0) {
        setSelectedConv((prev) => {
          if (!prev) return merged[0];
          return merged.find((m) => m.id === prev.id) || merged[0];
        });
      }
    };

    const unsubA = onSnapshot(
      qA,
      (snap) => {
        listA = snap.docs.map((d) => ({ id: d.id, ...(d.data() as ConversationItem) }));
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    const unsubB = onSnapshot(
      qB,
      (snap) => {
        listB = snap.docs.map((d) => ({ id: d.id, ...(d.data() as ConversationItem) }));
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    return () => {
      unsubA();
      unsubB();
    };
  }, [firebaseUser]);

  // Real-time messages for selected conversation + read receipt updates
  useEffect(() => {
    if (!firebaseUser || !selectedConv?.id) {
      setMessages([]);
      return;
    }

    const qMsgs = query(
      collection(db, 'messages'),
      where('conversationId', '==', selectedConv.id)
    );

    const unsub = onSnapshot(
      qMsgs,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as MessageItem) }))
          .sort((a, b) => {
            const tA = (a.createdAt as { seconds?: number })?.seconds || 0;
            const tB = (b.createdAt as { seconds?: number })?.seconds || 0;
            return tA - tB;
          });
        setMessages(list);

        // Mark unread incoming messages as read
        list.forEach((m) => {
          if (m.id && m.recipientId === firebaseUser.uid && !m.isRead) {
            void updateDoc(doc(db, 'messages', m.id), { isRead: true }).catch(() => undefined);
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
    );

    return () => unsub();
  }, [firebaseUser, selectedConv?.id]);

  // Load quick contact list from public profiles
  const [contacts, setContacts] = useState<Array<{ userId: string; displayName: string; role: string }>>([]);
  useEffect(() => {
    const loadContacts = async () => {
      if (!firebaseUser) return;
      try {
        const snap = await getDocs(query(collection(db, 'profiles'), where('isPublic', '==', true)));
        setContacts(
          snap.docs
            .map((d) => d.data() as { userId: string; displayName: string; role: string })
            .filter((p) => p.userId !== firebaseUser.uid)
        );
      } catch {
        // Optional helper
      }
    };
    void loadContacts();
  }, [firebaseUser]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account || !selectedConv?.id || !draft.trim()) return;
    if (selectedConv.blockedBy) return;

    const recipientId =
      selectedConv.participantA === firebaseUser.uid
        ? selectedConv.participantB
        : selectedConv.participantA;

    const bodyText = clampString(draft, MAX_LENGTHS.messageBody);
    setDraft('');

    try {
      await addDoc(collection(db, 'messages'), {
        conversationId: selectedConv.id,
        senderId: firebaseUser.uid,
        recipientId,
        body: bodyText,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'conversations', selectedConv.id), {
        lastMessage: clampString(bodyText, 500),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: recipientId,
        type: 'message',
        title: `New message from ${account.fullName}`,
        body: clampString(bodyText, 140),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'messages');
    }
  };

  const handleToggleBlock = async () => {
    if (!firebaseUser || !selectedConv?.id) return;
    const nextBlocked = selectedConv.blockedBy === firebaseUser.uid ? '' : firebaseUser.uid;
    try {
      await updateDoc(doc(db, 'conversations', selectedConv.id), {
        blockedBy: nextBlocked,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `conversations/${selectedConv.id}`);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedConv?.id || !reportReason.trim()) return;
    const otherUid =
      selectedConv.participantA === firebaseUser.uid
        ? selectedConv.participantB
        : selectedConv.participantA;
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: firebaseUser.uid,
        targetType: 'user',
        targetId: otherUid,
        reason: clampString(reportReason, MAX_LENGTHS.reason),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      setReportModalOpen(false);
      setReportReason('');
      setFeedback('Safety report submitted to platform administrators.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    }
  };

  const getOtherPartyName = (conv: ConversationItem) => {
    if (!firebaseUser) return '';
    return conv.participantA === firebaseUser.uid ? conv.participantBName : conv.participantAName;
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl overflow-hidden grid md:grid-cols-12 min-h-[540px]">
        {/* Conversations Sidebar */}
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-[#123C94] flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-[#123C94]">
            <h1 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-2">
              Private Messages
            </h1>
            {contacts.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  const chosen = contacts.find((c) => c.userId === e.target.value);
                  if (chosen) void ensureConversationWith(chosen.userId, chosen.displayName);
                  e.target.value = '';
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] px-3 py-2 text-xs"
              >
                <option value="" disabled>
                  Start conversation with partner...
                </option>
                {contacts.map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.displayName} ({c.role})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#123C94]">
            {conversations.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 dark:text-slate-300">
                No conversations yet. Message a mentor, employer, or candidate to start.
              </p>
            ) : (
              conversations.map((conv) => {
                const active = selectedConv?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConv(conv)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#168BFF]/10 dark:bg-[#123C94]/60'
                        : 'hover:bg-slate-50 dark:hover:bg-[#123C94]/30'
                    }`}
                  >
                    <p className="text-sm font-bold text-[#071B49] dark:text-white truncate">
                      {getOtherPartyName(conv)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-300 truncate mt-0.5">
                      {conv.lastMessage || 'No messages yet'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Chat Thread */}
        <div className="md:col-span-8 flex flex-col">
          {!selectedConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
              <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-sm">Select a conversation to view messages.</p>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-slate-200 dark:border-[#123C94] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#071B49] dark:text-white">
                    {getOtherPartyName(selectedConv)}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300">
                    End-to-end participant-restricted thread
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleBlock()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#123C94]/40 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {selectedConv.blockedBy === firebaseUser?.uid ? 'Unblock' : 'Block'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-medium hover:bg-red-50 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F7FA] dark:bg-[#040E27]">
                {messages.map((m) => {
                  const isMine = m.senderId === firebaseUser?.uid;
                  const ts = (m.createdAt as { seconds?: number })?.seconds;
                  const timeStr = ts
                    ? new Date(ts * 1000).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                          isMine
                            ? 'bg-[#168BFF] text-white'
                            : 'bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] text-[#17233B] dark:text-white'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 font-mono tabular-nums">
                        {timeStr} {isMine ? (m.isRead ? '· Read' : '· Sent') : ''}
                      </span>
                    </div>
                  );
                })}
              </div>

              {selectedConv.blockedBy ? (
                <div className="p-4 border-t border-slate-200 dark:border-[#123C94] text-xs text-red-600 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Messaging is paused because this conversation is blocked.</span>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSendMessage(e)}
                  className="p-3 border-t border-slate-200 dark:border-[#123C94] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] cursor-pointer min-h-[44px]"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {reportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold mb-2">Report Conversation</h3>
            <p className="text-xs text-slate-500 dark:text-slate-300 mb-3">
              Explain the policy violation, spam, or safety concern for administrator review.
            </p>
            <form onSubmit={(e) => void handleReportSubmit(e)} className="space-y-3">
              <textarea
                rows={4}
                required
                minLength={5}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
