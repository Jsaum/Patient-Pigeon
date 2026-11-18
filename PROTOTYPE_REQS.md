Document status: Draft — based on client meeting notes
Purpose: Define the functional requirements, non-functional requirements, and outstanding decisions for the final Patient Pigeon prototype.

1. Project Overview
   Patient Pigeon is a web-based platform designed to help healthcare professionals locate and distribute official patient information leaflets efficiently.
   The final prototype should demonstrate how Patient Pigeon could be implemented securely within NHS hospital environments, with the potential for wider NHS adoption.
   Primary Objective
   Demonstrate a secure, practical, and efficient system that hospitals could realistically adopt.
   The prototype must address three principal concerns:
   Security: How users are authenticated, permissions are controlled, and data is protected.
   Efficiency: How clinicians can locate and distribute information leaflets with minimal interaction.
   Accessibility: How the platform accommodates mobile users and patients accessing leaflets independently.
   The prototype is intended to demonstrate a viable solution rather than serve as a fully deployed NHS system.

2. Functional Requirements
   2.1 User Authentication and Access Control
   ID
   Requirement
   Status
   1
   The system must support individual clinician login and logout.
   Required
   2
   The system must distinguish between patient/public, clinician, and administrator access levels.
   Required
   3
   Only authorised clinicians may distribute leaflets through the system.
   Required
   4
   Patients/public users may access and read publicly available leaflets but cannot distribute them through the system.
   Required
   5
   Administrator permissions must be restricted to authorised users.
   Required
   6
   The system should support approval of clinician accounts rather than automatically granting access to every NHS email address.
   Required
   7
   The system should support assigning clinicians to hospital departments.
   Proposed

Important: Possession of an NHS email address does not automatically establish clinical authorisation.
2.2 Administration and Department Management
ID
Requirement
Status
8
The system must include an administrative interface for managing users and leaflets.
Required
9
Administrators must be able to add, update, and manage patient information leaflets.
Required
10
Administrators must be able to manage clinician permissions and control who can distribute leaflets.
Required
11
The system should support department-level management within hospitals.
Proposed
12
A system-level administrator should be able to oversee hospital departments and their administrators.
Proposed
13
Administrators should be able to assign approved users or email addresses to departments.
Proposed
14
Administrative responsibilities should be transferable when staff change departments or roles.
Proposed

2.3 Patient Information Leaflet Management

ID
Requirement
Status
15
The system must provide a searchable or browsable collection of official patient information leaflets.
Required
16
The system must display leaflet titles without adding independently written medical descriptions.
Required
17
Administrators must be able to update individual leaflets independently of other leaflets.
Required
18
The system must maintain leaflet approval or review information to help identify outdated content.
Required
19
The system must provide a way to identify and mark outdated leaflets.
Required
20
The system should support filtering leaflets by department, condition, or medical category.
Proposed

Leaflets are updated at irregular intervals rather than through a fixed batch schedule. The management system must therefore support individual updates.
2.4 Leaflet Distribution

ID
Requirement
Status
21
Authorised clinicians must be able to distribute leaflets by email.
Required
22
The system must support sending leaflets via SMS.
Required
23
Email and SMS messages should use an appropriate automated sender identity, such as a no-reply email address.
Proposed
24
The system must support generating QR codes that provide access to leaflets.
Required
25
Clinicians should be able to distribute leaflets with minimal steps.
Required
26
The system should prioritise low-cost distribution methods such as QR codes and email.
Required

QR codes are particularly important because SMS delivery incurs recurring costs, which could become significant if Patient Pigeon is adopted widely.
2.5 Personalisation and Preferences

ID
Requirement
Status
27
Clinicians should be able to select or create a department profile.
Proposed
28
The system should remember a clinician's previously selected hospital.
Proposed
29
The system should allow clinicians to save relevant preferences.
Proposed

2.6 Images and Visual Presentation

ID
Requirement
Status
30
The system should provide a library of images associated with relevant medical categories or body parts.
Proposed
31
Images used by the system must have appropriate usage rights.
Required
32
The prototype should use suitable existing imagery rather than AI-generated medical imagery.
Required
33
Images should support tags to simplify organisation and selection.
Proposed

2.7 Analytics, Tracking, and Reporting

ID
Requirement
Status
34
The system should record relevant administrative activity, including user approval and leaflet updates.
Proposed
35
The system should support tracking leaflet usage or distribution activity.
Proposed
36
The system should support exporting appropriate usage or administrative data.
Proposed
37
The system should support measuring QR code usage, where technically and legally appropriate.
Proposed

3. Non-Functional Requirements
   3.1 Security and Privacy
   1 — Secure Authentication: The prototype must demonstrate an appropriate authentication and authorisation approach for clinicians and administrators.
   2 — Role-Based Access: Users must only access functionality appropriate to their assigned role.
   3 — Accountability: Administrative actions should be attributable to individual users.
   4 — Data Protection: The proposed architecture must address personal data handling, access restrictions, and secure transmission of information.
   5 — NHS Adoption: Security decisions should be documented to explain how the system could be implemented within a hospital environment.
   3.2 Performance and Usability
   6 — Speed: Locating and distributing information leaflets must require minimal interaction, particularly for emergency department clinicians.
   7 — Mobile-First Design: The interface must be designed primarily for mobile devices, reflecting the client's estimate that approximately 70% of usage occurs on phones.
   8 — Responsive Layouts: Grid layouts, cards, navigation, and leaflet selection controls must adapt appropriately to smaller screens.
   9 — Visual Simplicity: The interface should use light, easy-on-the-eyes colours, such as white and blue.
   10 — Accessibility: The interface should be accessible and understandable to clinicians and patients with varying levels of technical experience.
   3.3 Scalability and Maintainability
   11 — Scalability: The proposed system architecture should accommodate additional hospitals and departments without requiring fundamental redesign.
   12 — Maintainability: Leaflets, departmental permissions, and administrative responsibilities should be manageable without changes to application code.
   13 — Staff Turnover: The access-control model should accommodate frequent changes in clinical and administrative personnel.
4. Outstanding Questions and Problems
   These questions require clarification before implementation decisions are finalised.
   4.1 Authentication and Security
   Q. 01 — Who manages clinician accounts?
   Will accounts be created by hospital administrators, central system administrators, or through a controlled registration process?
   Q. 02 — How are NHS email addresses verified?
   An NHS email address alone is insufficient to establish whether an individual should have clinical access. What additional approval process is required?
   Q. 03 — Who approves new clinicians?
   Should approval be handled by department administrators, hospital administrators, or a central system maintainer?
   Q. 04 — How will hospital IT systems interact with Patient Pigeon?
   Should the prototype demonstrate standalone authentication or outline integration with existing NHS identity systems?
   Q. 05 — What personal data needs to be stored?
   Does the system require patient information, or can distribution be handled without permanently storing patient details?
   4.2 Administrative Structure
   Q. 06 — What is the final administrative hierarchy?
   Should Patient Pigeon have department administrators, hospital administrators, and a central system maintainer?
   Q. 07 — How are administrator responsibilities transferred?
   Clinical staff rotate between roles and departments. Who assigns or revokes administrative permissions when this happens?
   Q. 08 — Can administrators oversee multiple departments or hospitals?
   Q. 09 — Who is responsible for approving and maintaining leaflets?
   Is this managed locally by hospitals or centrally?
   4.3 Leaflet Management
   Q. 10 — How is leaflet validity determined?
   Should each leaflet have an approval date, review date, expiry date, or a combination?
   Q. 11 — What happens when a leaflet becomes outdated?
   Should it be hidden, flagged, archived, or remain available with a warning?
   Q. 12 — Who verifies that replacement leaflets contain approved medical information?
   Q. 13 — Should leaflet categories be organised by department, medical condition, body part, or several classifications?
   4.4 Distribution and Analytics
   Q. 14 — How should QR code tracking work?
   Could the system count QR code visits or accesses without identifying individual patients?
   Q. 15 — Should QR codes be unique to each leaflet, hospital, department, or distribution event?
   Q. 16 — What distribution information should be recorded?
   For example, should the system record that a clinician sent a leaflet without retaining patient contact details?
   Q. 17 — What are the expected limitations of SMS distribution?
   Should SMS be available universally, restricted by department, or treated as an optional distribution channel?
   Q. 18 — What information should administrators be able to export?
   4.5 Prototype Scope
   Q. 19 — Which security features must function in the prototype, and which can be demonstrated through architecture documentation?
   Q. 20 — Is the final deliverable strictly a responsive web application, or should a future native mobile application also be considered?
   Q. 21 — Should the patient-facing interface be publicly accessible without login?
   Q. 22 — Which proposed features are essential for the final prototype, and which should remain future development considerations?

5. Prototype Priorities
   The following implementation order is recommended based on the client's feedback.
   Priority
   Area
   Rationale
   1
   Authentication and role-based permissions
   Demonstrates a credible approach to secure hospital adoption
   1
   Leaflet browsing and distribution
   Delivers the application's core functionality
   1
   Mobile-first clinician interface
   Supports the majority of anticipated usage
   1
   Administrative leaflet management
   Enables approved content to be maintained
   1
   QR code distribution
   Supports rapid and cost-effective leaflet access
   2
   Department profiles and preferences
   Improves recurring clinical workflows
   2
   Leaflet review and audit records
   Supports accountability and content currency
   2
   Usage analytics and export
   Provides evidence of adoption and usage
   3
   Image library and tagging
   Enhances visual organisation
   3
   Advanced QR code analytics
   Extends reporting capabilities

Note: These are proposed priorities.

6. Key Design Considerations
   The development team should avoid implementing shared administrator credentials as a solution to frequent staff rotation. Individual accounts with transferable permissions provide better accountability and security.
   Likewise, QR code tracking should focus on aggregate usage statistics where possible rather than collecting unnecessary patient information.
   The final prototype should be accompanied by a clear explanation of its security model, particularly the distinction between implemented prototype safeguards and additional controls required for real NHS deployment.
