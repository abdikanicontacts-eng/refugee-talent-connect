import type { CountryResourceItem } from '../types';

export const DEFAULT_COUNTRY_RESOURCES: CountryResourceItem[] = [
  {
    id: 'germany',
    country: 'Germany',
    workAuthorization:
      'Recognized refugees and persons granted subsidiary protection receive a residence permit granting unrestricted access to employment and self-employment. Asylum seekers living outside reception centers may apply for an employment permit after waiting periods defined by the Federal Employment Agency (BA) and local Foreigners Authority (Ausländerbehörde).',
    employmentRights:
      'All authorized workers in Germany are covered by statutory minimum wage laws, paid annual leave (minimum 20–24 working days depending on workweek), statutory health and pension insurance, written employment contract rights, and protection against unfair dismissal.',
    employerCompliance:
      'Employers must verify the residence document (Aufenthaltstitel, Aufenthaltsgestattung, or Duldung) notation regarding "Erwerbstätigkeit erlaubt" or "Beschäftigung gestattet" and register employees with statutory social security funds.',
    bankingAccess:
      'Under the Payment Accounts Act (Zahlungskontengesetz), everyone legally residing in the EU—including asylum seekers and persons with tolerated stay—has a statutory right to a Basic Payment Account (Basiskonto) at any consumer bank using valid identity/arrival documentation.',
    digitalPayments:
      'SEPA IBAN accounts support direct salary deposits, rent transfers, and contactless debit cards. Online verification may require in-branch PostIdent or Ausländerbehörde document verification if passport is unavailable.',
    remoteAndContracting:
      'Freelancing (Freiberufler or Gewerbe) is permitted with "Erwerbstätigkeit erlaubt" status and requires tax registration (Steuernummer) with the local Finanzamt.',
    officialLinks: [
      'https://www.make-it-in-germany.com/en/',
      'https://www.arbeitsagentur.de/en',
      'https://www.bamf.de/EN/Startseite/startseite_node.html',
      'https://www.anerkennung-in-deutschland.de/html/en/index.php',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'united_kingdom',
    country: 'United Kingdom',
    workAuthorization:
      'Individuals granted Refugee Status or Humanitarian Protection have full permission to work in any profession or self-employment without sponsorship. Asylum seekers waiting over 12 months for an initial decision through no fault of their own may apply to work in Shortage Occupation / Immigration Salary List roles.',
    employmentRights:
      'Protected by UK National Minimum Wage / National Living Wage, 5.6 weeks paid statutory holiday, statutory sick pay, workplace pension auto-enrolment, and Equality Act 2010 anti-discrimination protections.',
    employerCompliance:
      'Employers perform statutory Right to Work checks online via the Home Office Share Code system (eVisa / BRP transition) before employment begins.',
    bankingAccess:
      'UK banks offer Basic Bank Accounts with no monthly fees. Individuals without standard utility bills can use Home Office letters, local council letters, or partner NGO residency confirmations at participating high-street banks.',
    digitalPayments:
      'UK Faster Payments and BACS require a sort code and account number; digital fintech accounts often accept Biometric Residence / eVisa share codes.',
    remoteAndContracting:
      'Self-employment requires registering for Self Assessment with HMRC and obtaining a Unique Taxpayer Reference (UTR) and National Insurance Number.',
    officialLinks: [
      'https://www.gov.uk/check-job-applicant-right-to-work',
      'https://www.gov.uk/guidance/employing-refugees',
      'https://www.unhcr.org/uk/',
      'https://www.citizensadvice.org.uk/',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'canada',
    country: 'Canada',
    workAuthorization:
      'Protected persons, Convention refugees, and permanent residents have unrestricted authorization to work across Canada. Asylum claimants who have passed eligibility and medical checks can apply for an Open Work Permit through IRCC and obtain a Social Insurance Number (SIN).',
    employmentRights:
      'Employment standards (minimum wage, overtime, vacation pay, termination notice) are regulated at the provincial/territorial level or federally for regulated industries, alongside Canadian Human Rights Act protections.',
    employerCompliance:
      'Employers must verify a valid Social Insurance Number (SIN) and, for temporary/open work permit holders, confirm the work permit expiry date.',
    bankingAccess:
      'Under the Canadian Bank Act, individuals may open a personal retail bank account with acceptable ID combinations (such as Refugee Protection Claimant Document plus secondary ID) at major Canadian chartered banks.',
    digitalPayments:
      'Interac e-Transfer and direct payroll deposit work across all Canadian financial institutions once a chequing account is active.',
    remoteAndContracting:
      'Independent contractors and remote workers must report business income to the Canada Revenue Agency (CRA) and register for a GST/HST number if revenue exceeds statutory thresholds.',
    officialLinks: [
      'https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada.html',
      'https://www.canada.ca/en/employment-social-development/services/foreign-credentials.html',
      'https://www.canada.ca/en/financial-consumer-agency/services/banking/opening-bank-account.html',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'united_states',
    country: 'United States',
    workAuthorization:
      'Refugees and asylees are authorized to work incident to status. Refugees receive an Employment Authorization Document (EAD, Form I-766) upon arrival or can present Form I-94 with refugee admission stamp for Form I-9 verification; asylum applicants may apply for an EAD after statutory waiting periods.',
    employmentRights:
      'Protected under the Fair Labor Standards Act (FLSA) minimum wage and overtime rules, OSHA workplace safety standards, and Title VII anti-discrimination laws enforced by the EEOC.',
    employerCompliance:
      'Employers complete Form I-9 within 3 business days of hire and must accept valid List A/B/C documentation without demanding specific documents based on immigration status (IER anti-discrimination rule).',
    bankingAccess:
      'Many US credit unions, Community Development Financial Institutions (CDFIs), and national banks accept an EAD, I-94, or Individual Taxpayer Identification Number (ITIN) alongside a local address.',
    digitalPayments:
      'ACH direct deposit is standard for payroll; ITIN or SSN is required for tax reporting (W-2 or 1099-NEC).',
    remoteAndContracting:
      'Independent contracting requires reporting income on Form 1099-NEC with an SSN or ITIN, and complying with state business licensing where applicable.',
    officialLinks: [
      'https://www.uscis.gov/i-9-central',
      'https://www.dol.gov/general/topic/wages',
      'https://www.consumerfinance.gov/',
      'https://www.unhcr.org/us/',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'netherlands',
    country: 'Netherlands',
    workAuthorization:
      'Status holders (vergunninghouders) have free access to the Dutch labor market. Asylum seekers waiting at least 6 months for a decision may work with an employer-obtained TWV work permit (following the 2023 Council of State ruling removing the 24-week cap).',
    employmentRights:
      'Protected by Dutch statutory minimum hourly wage, collective labor agreements (CAOs), 8% holiday allowance, paid sick leave up to 2 years, and strict occupational safety regulations.',
    employerCompliance:
      'Employers must verify the W-document or residence card (verblijfsvergunning) and register the employee with a BSN (Burgerservicenummer) for payroll tax.',
    bankingAccess:
      'Under the Covenant on Basic Payment Accounts (Convenant Basisbetaalrekening), legally residing individuals without standard access can apply for a basic Dutch IBAN account.',
    digitalPayments:
      'iDEAL and SEPA transfers are standard across the Netherlands and integrate with Dutch IBAN accounts.',
    remoteAndContracting:
      'Self-employment (ZZP) requires registration with the Chamber of Commerce (KVK) and obtaining a BTW-id from the Belastingdienst.',
    officialLinks: [
      'https://www.rijksoverheid.nl/onderwerpen/werken-in-nederland',
      'https://www.uwv.nl/en',
      'https://idw.nl/en/',
      'https://www.kvk.nl/en/',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'sweden',
    country: 'Sweden',
    workAuthorization:
      'Residence permit holders have unrestricted work rights. Asylum seekers with an LMA card stamped AT-UND (exempt from work permit requirement) may work immediately while their application is processed.',
    employmentRights:
      'Sweden relies heavily on collective bargaining agreements (kollektivavtal), statutory annual leave (25 days), parental leave, and strong workplace environment protections.',
    employerCompliance:
      'Employers must notify the Swedish Migration Agency (Migrationsverket) when hiring an asylum seeker with AT-UND and register wages with Skatteverket.',
    bankingAccess:
      'EU Payment Accounts Directive guarantees access to a basic bank account in Sweden, though BankID issuance typically requires a Swedish personal identity number (personnummer) and Skatteverket ID card.',
    digitalPayments:
      'Direct bank transfers and Bankgiro/Swish are widely used once a Swedish bank account is established.',
    remoteAndContracting:
      'Freelancing requires F-tax (F-skatt) registration with the Swedish Tax Agency (Skatteverket).',
    officialLinks: [
      'https://www.migrationsverket.se/English/Private-individuals/Working-in-Sweden.html',
      'https://arbetsformedlingen.se/other-languages/english-engelska',
      'https://www.uhr.se/en/start/recognition-of-foreign-qualifications/',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'jordan',
    country: 'Jordan',
    workAuthorization:
      'Syrian and eligible refugees may apply for sector-specific or flexible work permits through the Ministry of Labour (MoL) and UNHCR/ILO-supported centers. Non-Syrian refugees generally require employer sponsorship and MoL approval.',
    employmentRights:
      'Jordanian Labour Law governs minimum wage, maximum 48-hour workweek, paid annual leave, and workplace injury protections for permit-holding workers.',
    employerCompliance:
      'Employers must ensure valid Ministry of Labour work permits and register employees with the Social Security Corporation (SSC) where required.',
    bankingAccess:
      'Refugees with valid MOI service cards or UNHCR Asylum Seeker Certificates can access licensed mobile wallets (JoMoPay) and select microfinance/bank accounts.',
    digitalPayments:
      'Central Bank of Jordan-regulated mobile wallets (CliQ / JoMoPay) provide accessible digital wage payments and bill settlement.',
    remoteAndContracting:
      'Home-based business registration is available in specific approved sectors subject to municipal and Ministry of Industry and Trade licensing.',
    officialLinks: [
      'https://help.unhcr.org/jordan/en/helpful-services-unhcr/work-permits/',
      'https://www.ilo.org/beirut/projects/jordan/lang--en/index.htm',
      'https://www.mol.gov.jo/',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'kenya',
    country: 'Kenya',
    workAuthorization:
      'Under the Refugees Act 2021, recognized refugees have legal pathways to apply for Class M work permits and engage in wage-earning employment or self-employment across Kenya, alongside East African Community documentation frameworks.',
    employmentRights:
      'Covered by the Kenyan Employment Act (minimum wage regulations, 21 days paid annual leave, written contracts for periods over 3 months, NSSF/SHIF protections).',
    employerCompliance:
      'Employers must verify valid Refugee ID / Alien Card and Class M permit authorization with the Department of Refugee Services (DRS) and Directorate of Immigration.',
    bankingAccess:
      'Refugee ID cards and Alien Cards issued by the Government of Kenya are accepted for opening accounts at participating commercial banks and microfinance institutions.',
    digitalPayments:
      'Mobile money (M-Pesa / Airtel Money) is widely accessible using an officially registered Alien Card or Refugee ID.',
    remoteAndContracting:
      'Contractors and freelancers require a KRA PIN from the Kenya Revenue Authority, obtainable with an Alien ID.',
    officialLinks: [
      'https://help.unhcr.org/kenya/',
      'https://refugee.go.ke/',
      'https://www.ilo.org/',
    ],
    lastReviewedAt: '2026-10-15',
  },
  {
    id: 'australia',
    country: 'Australia',
    workAuthorization:
      'Permanent Humanitarian visa holders (Subclasses 200, 201, 202, 203, 204, 866) have full work rights. Bridging visa holders may have work rights depending on individual visa conditions verified via VEVO.',
    employmentRights:
      'Protected by the Fair Work Act 2009 National Employment Standards (NES), national minimum wage, superannuation contributions, and safe workplace protections.',
    employerCompliance:
      'Employers verify work rights via the Department of Home Affairs VEVO (Visa Entitlement Verification Online) system and collect a Tax File Number (TFN).',
    bankingAccess:
      'Major Australian banks allow new arrivals to open transaction accounts within 6 weeks of arrival using passport/ImmiCard and simplified 100-point ID alternatives.',
    digitalPayments:
      'PayID / NPP instant bank transfers and direct employer payroll deposits require a BSB and Account Number plus TFN.',
    remoteAndContracting:
      'Independent contractors require an Australian Business Number (ABN) and must manage GST/income tax obligations via the ATO.',
    officialLinks: [
      'https://immi.homeaffairs.gov.au/visas/working-in-australia/vevo',
      'https://www.fairwork.gov.au/',
      'https://www.internationaleducation.gov.au/services-and-resources/pages/qualifications-recognition.aspx',
    ],
    lastReviewedAt: '2026-10-15',
  },
];
