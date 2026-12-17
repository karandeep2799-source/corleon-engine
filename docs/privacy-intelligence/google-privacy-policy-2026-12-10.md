# Google Privacy Policy Assessment

**Source:** Uploaded `2026_12_18_google_privacy_policy_en.pdf`  
**Policy effective date stated in source:** 10 December 2026  
**Assessment prepared:** 18 December 2026  
**Scope:** Source-grounded extraction and product/privacy engineering implications for Corleon Engine. This is not a legal opinion or an independent verification of Google's implementation.

## Executive summary

The policy describes collection across Google services, devices, browsers, Android, Chrome, and third-party sites/apps that use Google advertising, analytics, or embedded services. Collection can occur while signed in and while signed out. Signed-out information may be associated with identifiers tied to a browser, application, or device; signed-in information may also be stored with a Google Account.

The policy presents user controls for reviewing, exporting, deleting, and managing activity, personalization, ads, and account information. It also describes cross-service use, service-provider processing, specified legal disclosures, international processing, and retention periods that vary by data type and purpose.

## 1. Information inventory

| Data class | Examples described in the policy | Context / caveat |
|---|---|---|
| Account and identity | Name, password, optional phone number and payment information, email address | Account data and information users voluntarily provide |
| User content | Emails, photos, videos, documents, spreadsheets, comments, uploaded or received content | Content created, uploaded, or received through Google services |
| Apps, browsers and devices | Unique identifiers, browser/device type and settings, OS, carrier, phone number, app version | Includes interactions with Google services |
| Network and diagnostics | IP address, crash reports, system activity, request date/time and referrer URL | Collected when a Google service contacts Google's servers |
| Activity | Searches, watched videos, ad/content interactions, media interactions, purchases, communications/shares, partner-site/app activity, synced Chrome history | Depends on services used and account/activity settings |
| Communications metadata | Calling/receiving/forwarding numbers, sender/recipient email, timestamps, call duration, routing information, call/message types and volumes | Policy describes logs where users use Google services to make/receive calls or messages |
| Location | GPS and sensor data, IP address, Google-service activity, labelled places such as home/work, nearby Wi-Fi/cell/Bluetooth information | Type and retention depend partly on device and account settings |
| Third-party and public-source information | Publicly accessible sources, directory/business information, marketing/security partners, advertising/research partners, general age range | Policy describes these sources for particular service, safety, advertising, research and age-appropriate purposes |
| Cookie/storage identifiers | Cookies, pixel tags, local storage, application caches, databases, server logs, advertising IDs and other device identifiers | Identifier persistence and reset controls vary |

## 2. Purposes of processing

The policy groups purposes into:
1. Provide services, including search results and sharing suggestions.
2. Maintain and improve services, including outage tracking, troubleshooting and product improvements; it says information is anonymized where possible for these purposes.
3. Develop new services using information from existing services.
4. Personalize services, content, search results, recommendations and (depending on settings) ads.
5. Measure performance and analytics, including ad campaign measurement.
6. Communicate with users, including security notices and service updates.
7. Protect Google, users and the public by detecting, preventing and responding to fraud, abuse, security risks and technical issues.

The policy describes automated systems that analyze content for tailored experiences and abuse detection, and algorithms that recognize patterns.

## 3. Personalization and advertising

- Personalization and cross-service access are subject to available settings and the accessing service's policies/settings.
- Search or Gemini Apps may, when enabled/authorized, access information from other Google services such as Photos, Gmail and Drive for personalization.
- Personalized ads may be based on interests, activity or personalized Google-service content, depending on settings.
- The policy says personalized ads are not based on sensitive categories such as race, religion, sexual orientation or health.
- It says Drive, Gmail and Google Photos content is not used for personalized ads unless the user chooses to make data from those services available to other Google services that support personalized ads.
- It says Google does not share information that personally identifies a user with advertisers, such as name or email, unless the user asks it to; the policy gives a tap-to-call example where a phone number may be shared with a business.
- Ad and analytics services on partner sites/apps may link activity from those properties with activity from other sites/apps using Google services.

## 4. Sharing and disclosures

The policy says personal information is not shared outside Google except in described circumstances:
- **With consent:** including third-party apps/sites granted access through a Google Account; explicit consent for sensitive personal information.
- **With domain administrators/resellers:** organization-managed accounts may permit access to stored information, account statistics, password changes, suspension/termination, legal disclosures and restrictions on deletion/editing/settings.
- **For external processing:** affiliates and trusted businesses/persons process information under Google's instructions and subject to the policy and confidentiality/security measures.
- **For legal reasons:** responding to law, regulation, legal process or enforceable government requests; enforcing terms; addressing fraud/security/technical issues; protecting rights, property or safety.
- **Non-personally identifiable information:** may be shared publicly and with partners for trends, advertising and measurement; specified partners may collect browser/device information using their own cookies or similar technologies.
- **Corporate transactions:** merger, acquisition or asset sale provisions include confidentiality and notice before transfer or a different policy applies.

## 5. User controls and rights described by the source

The policy describes:
- Privacy Checkup.
- Personalization and Activity Controls, including YouTube History, Search Services History, Search Services Personalization and Web & App Activity.
- My Ad Center / ad settings.
- About You / personal information controls.
- Shared Endorsements.
- Controls for information shared by sites/apps using Google services.
- My Activity for reviewing, filtering and deleting activity.
- Google Dashboard for product-associated information.
- Personal Info for contact details.
- Signed-out search customization, YouTube history settings, browser cookie controls and Android device-level location settings.
- Exporting account data.
- Deleting content from individual services, individual activity, specific products, or the entire Google Account.
- Inactive Account Manager.
- Requests to remove content from specific Google services under applicable law and policy.

The policy distinguishes signed-in account controls from controls associated with a browser or device while signed out.

## 6. Retention and deletion

The source does **not** give one universal retention period. It says retention depends on data type, use and settings:
- Some information (such as personal info and user-created/uploaded content) remains until the user deletes it or chooses automatic deletion.
- Some data is automatically deleted or anonymized after a set period (the policy gives advertising data in server logs as an example).
- Some data, such as information about service-use frequency, may remain until account deletion.
- Some data may be retained longer for legitimate business or legal purposes, including security, fraud/abuse prevention and financial record-keeping.
- After deletion, copies may take time to disappear from active and backup systems; the policy describes a deletion process intended to remove data or retain it only in anonymized form.

**Engineering implication:** Do not promise immediate erasure or invent a retention duration. Model deletion as a tracked lifecycle with active-store deletion, backup expiry/processing, legal holds, and completion evidence.

## 7. Security statements in the policy

The source describes:
- Encryption to keep data private while in transit.
- Security features including Safe Browsing, Security Checkup and 2-Step Verification.
- Reviews of collection, storage and processing practices, including physical security.
- Access restriction to employees, contractors and agents who need information to process it, with contractual confidentiality obligations.
- Monitoring and automated blocking of some security threats, and notifications/guidance when Google detects risks.

The policy does not, in the passages reviewed, specify a complete technical control matrix, encryption-at-rest design, cryptographic algorithms, incident response timelines, or independent audit evidence. Corleon must not infer those details.

## 8. International processing and regulatory cooperation

The policy says information may be processed on servers outside the user's country, that data-protection laws vary, and that Google applies the protections described in the policy regardless of processing location. It also refers to legal frameworks for data transfers and cooperation with relevant regulators when formal written complaints about transfers cannot be resolved directly.

## 9. Scope, related notices and changes

- The policy says it applies to Google LLC and affiliates' services, including YouTube, Android and services on third-party sites such as advertising services.
- It excludes certain practices of other advertisers/organizations and third-party services that have their own separate privacy policies.
- It points to additional notices for Payments, Fiber, Gemini Apps, Google Fi, Google Workspace for Education, Read Along, YouTube Kids, Family Link/children's features, and Google Cloud/Workspace.
- It says it is updated from time to time, identifies publication dates, provides archived versions and may provide more prominent notice for significant changes.
- The source states the policy will not reduce rights under the policy without explicit consent.

## 10. Corleon Engine privacy-engineering requirements

1. **Data inventory:** classify identity, content, device, network, activity, location, communication metadata, advertising, and third-party-derived data separately.
2. **Purpose limitation:** every collection/use must carry a declared purpose; block secondary use without a compatible purpose and required consent/authorization.
3. **Consent ledger:** store purpose, data categories, recipient, policy/version, timestamp, collection channel, withdrawal timestamp and evidence. Do not treat a generic checkbox as blanket permission.
4. **Least privilege:** enforce tenant-scoped RBAC/ABAC and field-level access for sensitive categories; record privileged access.
5. **Data minimization:** collect only necessary fields; avoid storing raw content when derived metadata or a short-lived processing buffer is sufficient.
6. **Retention engine:** configurable retention schedules by category/purpose/jurisdiction, legal-hold support, deletion jobs, retry handling and deletion evidence.
7. **Export and deletion workflows:** support authenticated access/export requests, scoped deletion, downstream processor propagation, backup-expiry tracking and status visibility.
8. **Third-party governance:** maintain processor/recipient registry, purpose, data categories, contract status, location, transfer mechanism, scopes and review date.
9. **Telemetry hygiene:** redact secrets and personal data from logs; use pseudonymous identifiers; restrict log access and retention.
10. **Policy versioning:** preserve source URL/file hash, effective date, captured date, extracted sections and change diffs.
11. **AI governance:** no model training or secondary AI use of user content by default; require explicit, purpose-specific authorization and auditable configuration.
12. **Transparency:** show users what is collected, why, where it goes, how long it is retained, and how to export/delete/withdraw.

## 11. Evidence gaps and cautions

- This is a summary of the uploaded policy, not a verification of Google's actual operational practices.
- The policy references product-specific notices; those notices may add or vary details and must be reviewed before making product-specific claims.
- The source does not provide fixed retention periods for every data category.
- The policy is not, by itself, proof of compliance with India's DPDP Act or any other jurisdiction's law.
- Corleon should use the policy as a source record and design input, not copy Google's practices or treat them as a compliance template.

## Source navigation

- Pages 1–5: scope, account states, data collected, activity and location.
- Pages 6–8: purposes, personalization, ads, measurement, communications and safety.
- Pages 9–13: privacy controls, review/export/deletion and sharing by the user.
- Pages 14–15: disclosures, processors, legal reasons and partners.
- Pages 16–17: security, export/deletion, retention and international transfers.
- Pages 18–20: policy scope, related privacy practices, resources and key terms.
