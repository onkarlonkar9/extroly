# EXTROLY — Stitch UI/UX Design Reference Index

> **Design System:** [extroly_design_system.md](stitch_application_ui_redesign/extroly_design_system.md)  
> **Product Requirements:** [PRD.md](../product/PRD.md)  
> **Total Screens:** `315` static HTML/CSS prototypes (`stitch_application_ui_redesign/`)

This directory preserves the Stitch UI/UX design system and all **315 HTML reference screens** as visual direction and screen coverage input for upcoming planning stages (App Flow, UI/UX Design Brief, and Implementation).

## Important Scope & Alignment Notes (Per PRD)

- **Visual Reference != Confirmed MVP Scope:** Roughly one-third of these screens map to MVP; the rest cover Phase 2 (Spontaneous `"I'm Free"`, full Communities, People Search), Phase 3 (Paid Hosted Experiences, UPI/Razorpay Checkout, Payouts), and Internal Admin Ops.
- **Navigation Reconciliation:** Some Stitch prototypes (`explore_map`, `communities`, `profile`) display `Groups` in Tab 4, while `messages` displays `Messages`. Per [PRD Section 21](../product/PRD.md#21-navigation-requirements), canonical navigation uses **`Home | Explore | Create | Inbox | Profile`** (`Communities` lives inside Home, Explore, and Profile).
- **Auth & Onboarding Simplification:** Stitch `sign_up` includes Google Sign-In and phone hints, and `setup_*` spans 9 steps. Per [PRD Section 14](../product/PRD.md#14-detailed-mvp-requirements), MVP launches with **Email + Password + Email OTP** and a lean **4-step setup** (with optional progressive preferences).
- **Privacy & Verification:** Stitch `user_verification` depicts Aadhaar/PAN scanning. Per India DPDP Act data-minimization rules ([PRD Section 22](../product/PRD.md#22-safety-and-trust-requirements)), MVP does **not** collect government ID documents.

## Screen Inventory Summary

| Group | Screen Count | Primary PRD Phase Alignment |
| :--- | :---: | :--- |
| [1. Splash, Onboarding & Legal Consent](#1-splash-onboarding-legal-consent) | 11 | MVP core splash, 3-slide onboarding & consent; design system copy alignment. |
| [2. Authentication & Security](#2-authentication-security) | 14 | MVP uses Email + Password + Email OTP; Google/Apple OAuth & Active Sessions deferred to Phase 2. |
| [3. Profile Setup & Preferences](#3-profile-setup-preferences) | 25 | PRD compresses the 9-step Stitch wizard into 4 mandatory MVP steps + optional progressive completion. |
| [4. Home, Feed & Explore Discovery](#4-home-feed-explore-discovery) | 19 | Rule-based MVP recommendations + structured Explore search, filters, and sorting. |
| [5. EXTROLY Map & Location Privacy](#5-extroly-map-location-privacy) | 11 | MVP shows public Activity Pins + clusters + neighborhood precision; personal live locations excluded in MVP. |
| [6. Activities, Participation & Lifecycle](#6-activities-participation-lifecycle) | 32 | Core real-world meetup loop; Waitlists, QR check-in codes & public reliability scores deferred to Phase 2. |
| [7. Spontaneous Social Discovery (Phase 2)](#7-spontaneous-social-discovery-phase-2) | 10 | Full "I'm Free" availability broadcast & Quick Plans deferred from MVP to Phase 2. |
| [8. People Discovery & Connections](#8-people-discovery-connections) | 15 | MVP allows activity-anchored Connections only; standalone People Search & directory deferred to Phase 2. |
| [9. Messaging & Activity Chats](#9-messaging-activity-chats) | 17 | MVP includes Activity Group Chats + 1:1 Connection DMs (text-only); Message Requests, Media & Community Chats in Phase 2. |
| [10. Communities](#10-communities) | 20 | MVP includes curated/seed Pune Community discovery & joining; self-serve creation, posts & community chat in Phase 2. |
| [11. Notifications & Reminders](#11-notifications-reminders) | 14 | MVP push/in-app activity updates, reminders, join & connection pings. |
| [12. Profile, Personal Activities, Saved & Settings](#12-profile-personal-activities-saved-settings) | 19 | Personal hub, Saved activities, Help/FAQ, and DPDP-compliant Account Deletion. |
| [13. Safety, Trust, Reporting & Verification](#13-safety-trust-reporting-verification) | 20 | India-first safety baseline; Govt ID verification explicitly excluded from MVP (Phase 3 paid hosts only). |
| [14. Paid Hosted Experiences, Bookings & Reviews (Phase 3)](#14-paid-hosted-experiences-bookings-reviews-phase-3) | 36 | Commercial monetization, Razorpay/UPI ticketing, payouts, and public star reviews deferred to Phase 3. |
| [15. Invites, Referrals, Media & Shared System States](#15-invites-referrals-media-shared-system-states) | 28 | Media capture/upload and standard error/loading/offline UI states. |
| [16. Internal Operations & Admin Console](#16-internal-operations-admin-console) | 24 | Internal moderation/ops tooling (minimal triage queue in MVP; full analytics suite Phase 2/3). |

## 1. Splash, Onboarding & Legal Consent

MVP core splash, 3-slide onboarding & consent; design system copy alignment.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `splash` | Extroly — Splash | [code.html](stitch_application_ui_redesign/splash/code.html) | MVP |
| `welcome` | Extroly — Welcome | [code.html](stitch_application_ui_redesign/welcome/code.html) | MVP |
| `about_extroly` | Extroly — About Extroly | [code.html](stitch_application_ui_redesign/about_extroly/code.html) | MVP |
| `onboarding_explore_more` | Extroly — Explore More | [code.html](stitch_application_ui_redesign/onboarding_explore_more/code.html) | MVP |
| `onboarding_find_your_people` | Extroly — Find Your People | [code.html](stitch_application_ui_redesign/onboarding_find_your_people/code.html) | MVP |
| `onboarding_make_plans` | Extroly — Make Plans | [code.html](stitch_application_ui_redesign/onboarding_make_plans/code.html) | MVP |
| `onboarding_join_the_circle` | Extroly — Join the Circle | [code.html](stitch_application_ui_redesign/onboarding_join_the_circle/code.html) | MVP |
| `terms_of_service` | Extroly — Terms of Service | [code.html](stitch_application_ui_redesign/terms_of_service/code.html) | MVP |
| `terms_privacy_consent` | Extroly — Terms & Privacy Consent | [code.html](stitch_application_ui_redesign/terms_privacy_consent/code.html) | MVP |
| `privacy_policy` | Extroly — Privacy Policy | [code.html](stitch_application_ui_redesign/privacy_policy/code.html) | MVP |
| `community_guidelines` | Extroly — Community Guidelines | [code.html](stitch_application_ui_redesign/community_guidelines/code.html) | MVP |

## 2. Authentication & Security

MVP uses Email + Password + Email OTP; Google/Apple OAuth & Active Sessions deferred to Phase 2.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `sign_up` | Extroly — Sign Up | [code.html](stitch_application_ui_redesign/sign_up/code.html) | MVP (Email only; Google OAuth Phase 2) |
| `sign_in` | Extroly — Sign In | [code.html](stitch_application_ui_redesign/sign_in/code.html) | MVP (Email only; Google/Apple Phase 2) |
| `email_verification` | Extroly — Check Your Email | [code.html](stitch_application_ui_redesign/email_verification/code.html) | MVP |
| `otp_verification` | Extroly — OTP Verification | [code.html](stitch_application_ui_redesign/otp_verification/code.html) | MVP |
| `forgot_password` | Extroly — Forgot Password | [code.html](stitch_application_ui_redesign/forgot_password/code.html) | MVP |
| `reset_password` | Extroly — Reset Password | [code.html](stitch_application_ui_redesign/reset_password/code.html) | MVP |
| `password_reset_success` | Extroly — Password Reset Success | [code.html](stitch_application_ui_redesign/password_reset_success/code.html) | MVP |
| `change_password` | Extroly — Change Password | [code.html](stitch_application_ui_redesign/change_password/code.html) | MVP |
| `logout_confirmation` | Extroly — Logout Confirmation | [code.html](stitch_application_ui_redesign/logout_confirmation/code.html) | MVP |
| `security_settings` | Extroly — Security Settings | [code.html](stitch_application_ui_redesign/security_settings/code.html) | MVP |
| `session_expired` | Extroly — Session Expired | [code.html](stitch_application_ui_redesign/session_expired/code.html) | MVP |
| `unauthorized` | Extroly — Unauthorized | [code.html](stitch_application_ui_redesign/unauthorized/code.html) | MVP |
| `account_verification` | Extroly — Account Verification | [code.html](stitch_application_ui_redesign/account_verification/code.html) | Phase 2 |
| `active_sessions` | Extroly — Active Sessions | [code.html](stitch_application_ui_redesign/active_sessions/code.html) | Phase 2 |

## 3. Profile Setup & Preferences

PRD compresses the 9-step Stitch wizard into 4 mandatory MVP steps + optional progressive completion.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `setup_about_you` | Extroly — About You | [code.html](stitch_application_ui_redesign/setup_about_you/code.html) | MVP (Step 1) |
| `setup_add_profile_photo` | Extroly — Add Profile Photo | [code.html](stitch_application_ui_redesign/setup_add_profile_photo/code.html) | MVP (Step 1) |
| `setup_choose_your_interests` | Extroly — Choose Your Interests | [code.html](stitch_application_ui_redesign/setup_choose_your_interests/code.html) | MVP (Step 2) |
| `setup_location_setup` | Extroly — Location Setup | [code.html](stitch_application_ui_redesign/setup_location_setup/code.html) | MVP (Step 3) |
| `setup_location_permission` | Extroly — Location Permission | [code.html](stitch_application_ui_redesign/setup_location_permission/code.html) | MVP (Step 3 pre-prompt) |
| `setup_profile_preview` | Extroly — Profile Preview | [code.html](stitch_application_ui_redesign/setup_profile_preview/code.html) | MVP (Step 4) |
| `setup_profile_completion_success` | Extroly — Profile Complete | [code.html](stitch_application_ui_redesign/setup_profile_completion_success/code.html) | MVP (Step 4) |
| `setup_social_preferences` | Extroly — Social Preferences | [code.html](stitch_application_ui_redesign/setup_social_preferences/code.html) | MVP (Optional Progressive) |
| `setup_availability_preferences` | Extroly — Availability Preferences | [code.html](stitch_application_ui_redesign/setup_availability_preferences/code.html) | MVP (Optional Progressive) |
| `setup_activity_preferences` | Extroly — Activity Preferences | [code.html](stitch_application_ui_redesign/setup_activity_preferences/code.html) | MVP (Optional Progressive) |
| `setup_interest_details` | Extroly — Interest Details | [code.html](stitch_application_ui_redesign/setup_interest_details/code.html) | Phase 2 |
| `setup_choose_your_language` | Extroly — Choose Your Language | [code.html](stitch_application_ui_redesign/setup_choose_your_language/code.html) | Future (Multi-language) |
| `edit_profile` | Extroly — Edit Profile | [code.html](stitch_application_ui_redesign/edit_profile/code.html) | MVP |
| `edit_bio` | Extroly — Edit Bio | [code.html](stitch_application_ui_redesign/edit_bio/code.html) | MVP |
| `edit_interests` | Extroly — Edit Interests | [code.html](stitch_application_ui_redesign/edit_interests/code.html) | MVP |
| `edit_activity_preferences` | Extroly — Edit Activity Preferences | [code.html](stitch_application_ui_redesign/edit_activity_preferences/code.html) | MVP (Optional) |
| `edit_availability` | Extroly — Edit Availability | [code.html](stitch_application_ui_redesign/edit_availability/code.html) | MVP (Optional) |
| `edit_location_preferences` | Extroly — Edit Location Preferences | [code.html](stitch_application_ui_redesign/edit_location_preferences/code.html) | MVP |
| `change_profile_photo` | Extroly — Change Profile Photo | [code.html](stitch_application_ui_redesign/change_profile_photo/code.html) | MVP |
| `profile_completion` | Extroly — Profile Completion | [code.html](stitch_application_ui_redesign/profile_completion/code.html) | MVP |
| `profile_preview` | Extroly — Profile Preview | [code.html](stitch_application_ui_redesign/profile_preview/code.html) | MVP |
| `profile_visibility` | Extroly — Profile Visibility | [code.html](stitch_application_ui_redesign/profile_visibility/code.html) | MVP |
| `choose_city` | Extroly — Choose City | [code.html](stitch_application_ui_redesign/choose_city/code.html) | MVP (Pune launch; multi-city later) |
| `appearance` | Extroly — Appearance | [code.html](stitch_application_ui_redesign/appearance/code.html) | Phase 2 (Dark mode tokens ready) |
| `language` | Extroly — Language | [code.html](stitch_application_ui_redesign/language/code.html) | Future |

## 4. Home, Feed & Explore Discovery

Rule-based MVP recommendations + structured Explore search, filters, and sorting.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `home` | Extroly — Home | [code.html](stitch_application_ui_redesign/home/code.html) | MVP |
| `explore` | Extroly — Explore | [code.html](stitch_application_ui_redesign/explore/code.html) | MVP |
| `category_landing` | Extroly — Categories | [code.html](stitch_application_ui_redesign/category_landing/code.html) | MVP |
| `category_detail` | Extroly — Food & Coffee | [code.html](stitch_application_ui_redesign/category_detail/code.html) | MVP |
| `recommended_for_you` | Extroly — Recommended for You | [code.html](stitch_application_ui_redesign/recommended_for_you/code.html) | MVP (Rule-based) |
| `nearby_activities` | Extroly — Nearby Activities | [code.html](stitch_application_ui_redesign/nearby_activities/code.html) | MVP |
| `trending_activities` | Extroly — Trending Activities | [code.html](stitch_application_ui_redesign/trending_activities/code.html) | MVP |
| `today_s_activities` | Extroly — Today's Activities | [code.html](stitch_application_ui_redesign/today_s_activities/code.html) | MVP |
| `tonight_s_activities` | Extroly — Tonight's Activities | [code.html](stitch_application_ui_redesign/tonight_s_activities/code.html) | MVP |
| `this_weekend` | Extroly — This Weekend | [code.html](stitch_application_ui_redesign/this_weekend/code.html) | MVP |
| `free_activities` | Extroly — Free Activities | [code.html](stitch_application_ui_redesign/free_activities/code.html) | MVP |
| `search_results` | Extroly — Search Results | [code.html](stitch_application_ui_redesign/search_results/code.html) | MVP |
| `search_location` | Extroly — Search Location | [code.html](stitch_application_ui_redesign/search_location/code.html) | MVP |
| `activity_search_results` | Extroly — Activity Search Results | [code.html](stitch_application_ui_redesign/activity_search_results/code.html) | MVP |
| `activity_search_empty_state` | Extroly — No Results Found | [code.html](stitch_application_ui_redesign/activity_search_empty_state/code.html) | MVP |
| `activity_search_loading_error` | Extroly — Search Loading & Error | [code.html](stitch_application_ui_redesign/activity_search_loading_error/code.html) | MVP |
| `filter_bottom_sheet` | Extroly — Filter Plans | [code.html](stitch_application_ui_redesign/filter_bottom_sheet/code.html) | MVP |
| `sort_results` | Extroly — Sort Results | [code.html](stitch_application_ui_redesign/sort_results/code.html) | MVP |
| `search_suggestions` | Extroly — Search Suggestions | [code.html](stitch_application_ui_redesign/search_suggestions/code.html) | Phase 2 |

## 5. EXTROLY Map & Location Privacy

MVP shows public Activity Pins + clusters + neighborhood precision; personal live locations excluded in MVP.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `explore_map` | Extroly — Explore Map | [code.html](stitch_application_ui_redesign/explore_map/code.html) | MVP (Activity Pins only) |
| `map_activity_preview` | Extroly — Map Activity Preview | [code.html](stitch_application_ui_redesign/map_activity_preview/code.html) | MVP |
| `map_filter` | Extroly — Map Filter | [code.html](stitch_application_ui_redesign/map_filter/code.html) | MVP |
| `location_details` | Extroly — Location Details | [code.html](stitch_application_ui_redesign/location_details/code.html) | MVP |
| `meeting_point` | Extroly — Meeting Point | [code.html](stitch_application_ui_redesign/meeting_point/code.html) | MVP (Revealed after join) |
| `change_meeting_point` | Extroly — Change Meeting Point | [code.html](stitch_application_ui_redesign/change_meeting_point/code.html) | MVP (Host) |
| `directions` | Extroly — Directions | [code.html](stitch_application_ui_redesign/directions/code.html) | MVP (External maps handoff for confirmed attendees) |
| `location_permission` | Extroly — Location Permission | [code.html](stitch_application_ui_redesign/location_permission/code.html) | MVP |
| `location_permission_denied` | Extroly — Location Permission Denied | [code.html](stitch_application_ui_redesign/location_permission_denied/code.html) | MVP |
| `location_privacy` | Extroly — Location Privacy | [code.html](stitch_application_ui_redesign/location_privacy/code.html) | MVP |
| `location_unavailable` | Extroly — Location Unavailable | [code.html](stitch_application_ui_redesign/location_unavailable/code.html) | MVP |

## 6. Activities, Participation & Lifecycle

Core real-world meetup loop; Waitlists, QR check-in codes & public reliability scores deferred to Phase 2.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `create_activity` | Extroly — Create Activity | [code.html](stitch_application_ui_redesign/create_activity/code.html) | MVP |
| `create_step_1_details` | Extroly — Create Step 1 | [code.html](stitch_application_ui_redesign/create_step_1_details/code.html) | MVP |
| `create_step_2_schedule` | Extroly — Create Step 2 | [code.html](stitch_application_ui_redesign/create_step_2_schedule/code.html) | MVP |
| `create_step_3_participation` | Extroly — Create Step 3 | [code.html](stitch_application_ui_redesign/create_step_3_participation/code.html) | MVP |
| `preview_activity` | Extroly — Preview Activity | [code.html](stitch_application_ui_redesign/preview_activity/code.html) | MVP |
| `activity_detail` | Extroly — Activity Detail | [code.html](stitch_application_ui_redesign/activity_detail/code.html) | MVP |
| `activity_rules` | Extroly — Activity Rules | [code.html](stitch_application_ui_redesign/activity_rules/code.html) | MVP |
| `activity_join_confirmation` | Extroly — Confirm Join | [code.html](stitch_application_ui_redesign/activity_join_confirmation/code.html) | MVP |
| `request_to_join` | Extroly — Request to Join | [code.html](stitch_application_ui_redesign/request_to_join/code.html) | MVP |
| `request_submitted` | Extroly — Request Submitted | [code.html](stitch_application_ui_redesign/request_submitted/code.html) | MVP |
| `join_request_pending` | Extroly — Join Request Pending | [code.html](stitch_application_ui_redesign/join_request_pending/code.html) | MVP |
| `request_rejected` | Extroly — Request Not Approved | [code.html](stitch_application_ui_redesign/request_rejected/code.html) | MVP |
| `join_success` | Extroly — Join Success | [code.html](stitch_application_ui_redesign/join_success/code.html) | MVP |
| `join_failed` | Extroly — Join Failed | [code.html](stitch_application_ui_redesign/join_failed/code.html) | MVP |
| `accept_request` | Extroly — Request Accepted | [code.html](stitch_application_ui_redesign/accept_request/code.html) | MVP (Host) |
| `reject_request` | Extroly — Request Declined | [code.html](stitch_application_ui_redesign/reject_request/code.html) | MVP (Host) |
| `participant_list` | Extroly — Participant List | [code.html](stitch_application_ui_redesign/participant_list/code.html) | MVP |
| `participant_profile_preview` | Extroly — Participant Preview | [code.html](stitch_application_ui_redesign/participant_profile_preview/code.html) | MVP |
| `activity_full` | Extroly — Activity Full | [code.html](stitch_application_ui_redesign/activity_full/code.html) | MVP |
| `activity_updated` | Extroly — Activity Updated | [code.html](stitch_application_ui_redesign/activity_updated/code.html) | MVP |
| `activity_cancelled` | Extroly — Activity Cancelled | [code.html](stitch_application_ui_redesign/activity_cancelled/code.html) | MVP |
| `cancel_participation` | Extroly — Cancel Participation | [code.html](stitch_application_ui_redesign/cancel_participation/code.html) | MVP |
| `cancellation_confirmation` | Extroly — Cancellation Confirmed | [code.html](stitch_application_ui_redesign/cancellation_confirmation/code.html) | MVP |
| `activity_completed` | Extroly — Activity Completed | [code.html](stitch_application_ui_redesign/activity_completed/code.html) | MVP |
| `activity_feedback` | Extroly — Activity Feedback | [code.html](stitch_application_ui_redesign/activity_feedback/code.html) | MVP (Private quality feedback) |
| `activity_visibility` | Extroly — Activity Visibility | [code.html](stitch_application_ui_redesign/activity_visibility/code.html) | Phase 2 (Invite-only toggle) |
| `activity_waitlist` | Extroly — Activity Waitlist | [code.html](stitch_application_ui_redesign/activity_waitlist/code.html) | Phase 2 |
| `activity_ready` | Extroly — Activity Ready | [code.html](stitch_application_ui_redesign/activity_ready/code.html) | Phase 2 |
| `activity_check_in` | Extroly — Activity Check-in | [code.html](stitch_application_ui_redesign/activity_check_in/code.html) | Phase 2 (QR/4-digit check-in) |
| `attendance_reliability` | Extroly — Attendance Reliability | [code.html](stitch_application_ui_redesign/attendance_reliability/code.html) | Phase 2 (Public badge; silent in MVP) |
| `activity_invitation` | Extroly — Activity Invitation | [code.html](stitch_application_ui_redesign/activity_invitation/code.html) | Phase 2 |
| `select_participants` | Extroly — Select Participants | [code.html](stitch_application_ui_redesign/select_participants/code.html) | Phase 2 |

## 7. Spontaneous Social Discovery (Phase 2)

Full "I'm Free" availability broadcast & Quick Plans deferred from MVP to Phase 2.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `spontaneous_live_feed` | Extroly — Spontaneous Plans Feed | [code.html](stitch_application_ui_redesign/spontaneous_live_feed/code.html) | Phase 2 |
| `spontaneous_available_people` | Extroly — Available People | [code.html](stitch_application_ui_redesign/spontaneous_available_people/code.html) | Phase 2 |
| `spontaneous_choose_mood` | Extroly — Choose Activity Mood | [code.html](stitch_application_ui_redesign/spontaneous_choose_mood/code.html) | Phase 2 |
| `spontaneous_choose_time` | Extroly — Choose Availability Time | [code.html](stitch_application_ui_redesign/spontaneous_choose_time/code.html) | Phase 2 |
| `spontaneous_availability_settings` | Extroly — Availability Settings | [code.html](stitch_application_ui_redesign/spontaneous_availability_settings/code.html) | Phase 2 |
| `spontaneous_availability_expired` | Extroly — Availability Expired | [code.html](stitch_application_ui_redesign/spontaneous_availability_expired/code.html) | Phase 2 |
| `spontaneous_create_quick_plan` | Extroly — Create Quick Plan | [code.html](stitch_application_ui_redesign/spontaneous_create_quick_plan/code.html) | Phase 2 |
| `spontaneous_quick_plan_preview` | Extroly — Quick Plan Preview | [code.html](stitch_application_ui_redesign/spontaneous_quick_plan_preview/code.html) | Phase 2 |
| `spontaneous_quick_plan_published` | Extroly — Quick Plan Published | [code.html](stitch_application_ui_redesign/spontaneous_quick_plan_published/code.html) | Phase 2 |
| `availability_privacy` | Extroly — Availability Privacy | [code.html](stitch_application_ui_redesign/availability_privacy/code.html) | Phase 2 |

## 8. People Discovery & Connections

MVP allows activity-anchored Connections only; standalone People Search & directory deferred to Phase 2.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `person_profile` | Extroly — Person Profile | [code.html](stitch_application_ui_redesign/person_profile/code.html) | MVP (Co-participant context) |
| `connection_profile` | Extroly — Connection Profile | [code.html](stitch_application_ui_redesign/connection_profile/code.html) | MVP |
| `connections_list` | Extroly — Connections | [code.html](stitch_application_ui_redesign/connections_list/code.html) | MVP |
| `connection_requests` | Extroly — Connection Requests | [code.html](stitch_application_ui_redesign/connection_requests/code.html) | MVP |
| `connection_request_received` | Extroly — Connection Request Received | [code.html](stitch_application_ui_redesign/connection_request_received/code.html) | MVP |
| `connection_request_sent` | Extroly — Connection Request Sent | [code.html](stitch_application_ui_redesign/connection_request_sent/code.html) | MVP |
| `send_connection_request` | Extroly — Send Connection Request | [code.html](stitch_application_ui_redesign/send_connection_request/code.html) | MVP |
| `connection_removed` | Extroly — Connection Removed | [code.html](stitch_application_ui_redesign/connection_removed/code.html) | MVP |
| `remove_connection` | Extroly — Remove Connection | [code.html](stitch_application_ui_redesign/remove_connection/code.html) | MVP |
| `shared_interests` | Extroly — Shared Interests | [code.html](stitch_application_ui_redesign/shared_interests/code.html) | MVP |
| `mutual_activities` | Extroly — Mutual Activities | [code.html](stitch_application_ui_redesign/mutual_activities/code.html) | MVP |
| `user_unavailable` | Extroly — User Unavailable | [code.html](stitch_application_ui_redesign/user_unavailable/code.html) | MVP |
| `people_search` | Extroly — People Search | [code.html](stitch_application_ui_redesign/people_search/code.html) | Phase 2 |
| `people_filters` | Extroly — People Filters | [code.html](stitch_application_ui_redesign/people_filters/code.html) | Phase 2 |
| `suggested_people` | Extroly — Suggested People | [code.html](stitch_application_ui_redesign/suggested_people/code.html) | Phase 2 |

## 9. Messaging & Activity Chats

MVP includes Activity Group Chats + 1:1 Connection DMs (text-only); Message Requests, Media & Community Chats in Phase 2.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `messages` | Extroly — Messages | [code.html](stitch_application_ui_redesign/messages/code.html) | MVP (Tab 4: Inbox) |
| `activity_chat` | Extroly — Activity Chat | [code.html](stitch_application_ui_redesign/activity_chat/code.html) | MVP |
| `activity_chat_preview` | Extroly — Activity Chat Preview | [code.html](stitch_application_ui_redesign/activity_chat_preview/code.html) | MVP |
| `group_chat` | Extroly — Group Chat | [code.html](stitch_application_ui_redesign/group_chat/code.html) | MVP |
| `group_chat_details` | Extroly — Group Chat Details | [code.html](stitch_application_ui_redesign/group_chat_details/code.html) | MVP |
| `group_members` | Extroly — Group Members | [code.html](stitch_application_ui_redesign/group_members/code.html) | MVP |
| `group_member_added` | Extroly — Group Member Added | [code.html](stitch_application_ui_redesign/group_member_added/code.html) | MVP |
| `individual_chat` | Extroly — Direct Chat | [code.html](stitch_application_ui_redesign/individual_chat/code.html) | MVP (Connections only) |
| `chat_room` | Extroly — Chat Room | [code.html](stitch_application_ui_redesign/chat_room/code.html) | MVP |
| `new_message` | Extroly — New Message | [code.html](stitch_application_ui_redesign/new_message/code.html) | MVP |
| `new_chat_select_person` | Extroly — Select Person | [code.html](stitch_application_ui_redesign/new_chat_select_person/code.html) | MVP |
| `message_failed` | Extroly — Message Failed | [code.html](stitch_application_ui_redesign/message_failed/code.html) | MVP |
| `mute_conversation` | Extroly — Mute Conversation | [code.html](stitch_application_ui_redesign/mute_conversation/code.html) | MVP |
| `chat_empty_state` | Extroly — Chat Empty State | [code.html](stitch_application_ui_redesign/chat_empty_state/code.html) | MVP |
| `message_request` | Extroly — Message Requests | [code.html](stitch_application_ui_redesign/message_request/code.html) | Phase 2 |
| `message_request_detail` | Extroly — Message Request Detail | [code.html](stitch_application_ui_redesign/message_request_detail/code.html) | Phase 2 |
| `shared_media` | Extroly — Shared Media | [code.html](stitch_application_ui_redesign/shared_media/code.html) | Phase 2 |

## 10. Communities

MVP includes curated/seed Pune Community discovery & joining; self-serve creation, posts & community chat in Phase 2.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `communities` | Extroly — Communities | [code.html](stitch_application_ui_redesign/communities/code.html) | MVP (Curated seed list) |
| `community_preview` | Extroly — Community Preview | [code.html](stitch_application_ui_redesign/community_preview/code.html) | MVP |
| `community_activities` | Extroly — Community Activities | [code.html](stitch_application_ui_redesign/community_activities/code.html) | MVP |
| `community_members` | Extroly — Community Members | [code.html](stitch_application_ui_redesign/community_members/code.html) | MVP |
| `community_rules` | Extroly — Community Rules | [code.html](stitch_application_ui_redesign/community_rules/code.html) | MVP |
| `join_community` | Extroly — Join Community | [code.html](stitch_application_ui_redesign/join_community/code.html) | MVP |
| `leave_community` | Extroly — Leave Community | [code.html](stitch_application_ui_redesign/leave_community/code.html) | MVP |
| `leave_confirmation` | Extroly — Left Community | [code.html](stitch_application_ui_redesign/leave_confirmation/code.html) | MVP |
| `community_empty_state` | Extroly — Community Empty State | [code.html](stitch_application_ui_redesign/community_empty_state/code.html) | MVP |
| `my_communities` | Extroly — My Communities | [code.html](stitch_application_ui_redesign/my_communities/code.html) | MVP |
| `create_community` | Extroly — Create Community | [code.html](stitch_application_ui_redesign/create_community/code.html) | Phase 2 |
| `create_community_details` | Extroly — Create Community Details | [code.html](stitch_application_ui_redesign/create_community_details/code.html) | Phase 2 |
| `edit_community` | Extroly — Edit Community | [code.html](stitch_application_ui_redesign/edit_community/code.html) | Phase 2 |
| `community_cover_upload` | Extroly — Community Cover Upload | [code.html](stitch_application_ui_redesign/community_cover_upload/code.html) | Phase 2 |
| `community_admins` | Extroly — Community Admins | [code.html](stitch_application_ui_redesign/community_admins/code.html) | Phase 2 |
| `community_posts` | Extroly — Community Posts | [code.html](stitch_application_ui_redesign/community_posts/code.html) | Phase 2 |
| `community_chat` | Extroly — Community Chat | [code.html](stitch_application_ui_redesign/community_chat/code.html) | Phase 2 |
| `community_invite` | Extroly — Community Invite | [code.html](stitch_application_ui_redesign/community_invite/code.html) | Phase 2 |
| `community_settings` | Extroly — Community Settings | [code.html](stitch_application_ui_redesign/community_settings/code.html) | Phase 2 |
| `saved_communities` | Extroly — Saved Communities | [code.html](stitch_application_ui_redesign/saved_communities/code.html) | Phase 2 |

## 11. Notifications & Reminders

MVP push/in-app activity updates, reminders, join & connection pings.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `notifications` | Extroly — Notifications | [code.html](stitch_application_ui_redesign/notifications/code.html) | MVP |
| `notification_detail` | Extroly — Notification Detail | [code.html](stitch_application_ui_redesign/notification_detail/code.html) | MVP |
| `notification_empty_state` | Extroly — Notification Empty State | [code.html](stitch_application_ui_redesign/notification_empty_state/code.html) | MVP |
| `notification_preferences` | Extroly — Notification Preferences | [code.html](stitch_application_ui_redesign/notification_preferences/code.html) | MVP |
| `notification_settings` | Extroly — Notification Settings | [code.html](stitch_application_ui_redesign/notification_settings/code.html) | MVP |
| `push_permission_explanation` | Extroly — Push Permission Explanation | [code.html](stitch_application_ui_redesign/push_permission_explanation/code.html) | MVP |
| `email_preferences` | Extroly — Email Preferences | [code.html](stitch_application_ui_redesign/email_preferences/code.html) | MVP |
| `activity_reminder_details` | Extroly — Activity Reminder | [code.html](stitch_application_ui_redesign/activity_reminder_details/code.html) | MVP |
| `reminder_detail` | Extroly — Reminder Detail | [code.html](stitch_application_ui_redesign/reminder_detail/code.html) | MVP |
| `join_approval_notification` | Extroly — Join Approval Notification | [code.html](stitch_application_ui_redesign/join_approval_notification/code.html) | MVP |
| `join_request_notification` | Extroly — Join Request Notification | [code.html](stitch_application_ui_redesign/join_request_notification/code.html) | MVP |
| `connection_request_notification` | Extroly — Connection Request Notification | [code.html](stitch_application_ui_redesign/connection_request_notification/code.html) | MVP |
| `community_notification` | Extroly — Community Notification | [code.html](stitch_application_ui_redesign/community_notification/code.html) | MVP (Activity alerts) |
| `booking_notification` | Extroly — Booking Notification | [code.html](stitch_application_ui_redesign/booking_notification/code.html) | Phase 3 |

## 12. Profile, Personal Activities, Saved & Settings

Personal hub, Saved activities, Help/FAQ, and DPDP-compliant Account Deletion.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `profile` | Extroly — Profile | [code.html](stitch_application_ui_redesign/profile/code.html) | MVP (Tab 5) |
| `my_activities` | Extroly — My Activities | [code.html](stitch_application_ui_redesign/my_activities/code.html) | MVP |
| `activities_i_created` | Extroly — Activities I Created | [code.html](stitch_application_ui_redesign/activities_i_created/code.html) | MVP |
| `activities_i_joined` | Extroly — Activities I Joined | [code.html](stitch_application_ui_redesign/activities_i_joined/code.html) | MVP |
| `past_activities` | Extroly — Past Activities | [code.html](stitch_application_ui_redesign/past_activities/code.html) | MVP |
| `saved_activities` | Extroly — Saved Activities | [code.html](stitch_application_ui_redesign/saved_activities/code.html) | MVP |
| `remove_saved_activity` | Extroly — Remove Saved Activity | [code.html](stitch_application_ui_redesign/remove_saved_activity/code.html) | MVP |
| `saved_empty_state` | Extroly — Saved Empty State | [code.html](stitch_application_ui_redesign/saved_empty_state/code.html) | MVP |
| `settings_home` | Extroly — Settings Home | [code.html](stitch_application_ui_redesign/settings_home/code.html) | MVP |
| `account_settings` | Extroly — Account Settings | [code.html](stitch_application_ui_redesign/account_settings/code.html) | MVP |
| `privacy_settings` | Extroly — Privacy Settings | [code.html](stitch_application_ui_redesign/privacy_settings/code.html) | MVP |
| `delete_account` | Extroly — Delete Account | [code.html](stitch_application_ui_redesign/delete_account/code.html) | MVP |
| `delete_confirmation` | Extroly — Delete Confirmation | [code.html](stitch_application_ui_redesign/delete_confirmation/code.html) | MVP |
| `help_centre` | Extroly — Help Centre | [code.html](stitch_application_ui_redesign/help_centre/code.html) | MVP |
| `faq` | Extroly — FAQ | [code.html](stitch_application_ui_redesign/faq/code.html) | MVP |
| `contact_support` | Extroly — Contact Support | [code.html](stitch_application_ui_redesign/contact_support/code.html) | MVP |
| `my_collections` | Extroly — My Collections | [code.html](stitch_application_ui_redesign/my_collections/code.html) | Phase 2 |
| `collection_detail` | Extroly — Collection Detail | [code.html](stitch_application_ui_redesign/collection_detail/code.html) | Phase 2 |
| `create_collection` | Extroly — Create Collection | [code.html](stitch_application_ui_redesign/create_collection/code.html) | Phase 2 |

## 13. Safety, Trust, Reporting & Verification

India-first safety baseline; Govt ID verification explicitly excluded from MVP (Phase 3 paid hosts only).

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `safety_centre` | Extroly — Safety Centre | [code.html](stitch_application_ui_redesign/safety_centre/code.html) | MVP |
| `safety_settings` | Extroly — Safety Settings | [code.html](stitch_application_ui_redesign/safety_settings/code.html) | MVP |
| `safety_tips_before_joining` | Extroly — Safety Tips Before Joining | [code.html](stitch_application_ui_redesign/safety_tips_before_joining/code.html) | MVP |
| `meet_safely_guide` | Extroly — Meet Safely Guide | [code.html](stitch_application_ui_redesign/meet_safely_guide/code.html) | MVP |
| `emergency_information` | Extroly — Emergency Information | [code.html](stitch_application_ui_redesign/emergency_information/code.html) | MVP |
| `block_user` | Extroly — Block User | [code.html](stitch_application_ui_redesign/block_user/code.html) | MVP |
| `blocked_users` | Extroly — Blocked Users | [code.html](stitch_application_ui_redesign/blocked_users/code.html) | MVP |
| `blocked_user_profile` | Extroly — Blocked User Profile | [code.html](stitch_application_ui_redesign/blocked_user_profile/code.html) | MVP |
| `report_activity` | Extroly — Report Activity | [code.html](stitch_application_ui_redesign/report_activity/code.html) | MVP |
| `report_community` | Extroly — Report Community | [code.html](stitch_application_ui_redesign/report_community/code.html) | MVP |
| `report_conversation` | Extroly — Report Conversation | [code.html](stitch_application_ui_redesign/report_conversation/code.html) | MVP |
| `report_details` | Extroly — Report Details | [code.html](stitch_application_ui_redesign/report_details/code.html) | MVP |
| `report_host` | Extroly — Report Host | [code.html](stitch_application_ui_redesign/report_host/code.html) | MVP |
| `report_reason` | Extroly — Report Reason | [code.html](stitch_application_ui_redesign/report_reason/code.html) | MVP |
| `report_submitted` | Extroly — Report Submitted | [code.html](stitch_application_ui_redesign/report_submitted/code.html) | MVP |
| `report_user` | Extroly — Report User | [code.html](stitch_application_ui_redesign/report_user/code.html) | MVP |
| `incident_report` | Extroly — Incident Report | [code.html](stitch_application_ui_redesign/incident_report/code.html) | MVP |
| `moderation_status` | Extroly — Moderation Status | [code.html](stitch_application_ui_redesign/moderation_status/code.html) | MVP |
| `user_verification` | Extroly — User Verification | [code.html](stitch_application_ui_redesign/user_verification/code.html) | Phase 3 (Paid hosts only; no Aadhaar in MVP) |
| `verification_status` | Extroly — Verification Status | [code.html](stitch_application_ui_redesign/verification_status/code.html) | Phase 2/3 |

## 14. Paid Hosted Experiences, Bookings & Reviews (Phase 3)

Commercial monetization, Razorpay/UPI ticketing, payouts, and public star reviews deferred to Phase 3.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `experiences_discovery` | Extroly — Experiences Discovery | [code.html](stitch_application_ui_redesign/experiences_discovery/code.html) | Phase 3 |
| `hosted_experience_details` | Extroly — Hosted Experience Details | [code.html](stitch_application_ui_redesign/hosted_experience_details/code.html) | Phase 3 |
| `paid_experiences` | Extroly — Paid Experiences | [code.html](stitch_application_ui_redesign/paid_experiences/code.html) | Phase 3 |
| `saved_experiences` | Extroly — Saved Experiences | [code.html](stitch_application_ui_redesign/saved_experiences/code.html) | Phase 3 |
| `create_hosted_experience` | Extroly — Create Hosted Experience | [code.html](stitch_application_ui_redesign/create_hosted_experience/code.html) | Phase 3 |
| `my_hosted_experiences` | Extroly — My Hosted Experiences | [code.html](stitch_application_ui_redesign/my_hosted_experiences/code.html) | Phase 3 |
| `experience_schedule` | Extroly — Experience Schedule | [code.html](stitch_application_ui_redesign/experience_schedule/code.html) | Phase 3 |
| `experience_check_in` | Extroly — Experience Check-in | [code.html](stitch_application_ui_redesign/experience_check_in/code.html) | Phase 3 |
| `experience_completed` | Extroly — Experience Completed | [code.html](stitch_application_ui_redesign/experience_completed/code.html) | Phase 3 |
| `host_profile` | Extroly — Host Profile | [code.html](stitch_application_ui_redesign/host_profile/code.html) | Phase 2/3 |
| `host_search` | Extroly — Host Search | [code.html](stitch_application_ui_redesign/host_search/code.html) | Phase 3 |
| `host_dashboard` | Extroly — Host Dashboard | [code.html](stitch_application_ui_redesign/host_dashboard/code.html) | Phase 3 |
| `host_earnings` | Extroly — Host Earnings | [code.html](stitch_application_ui_redesign/host_earnings/code.html) | Phase 3 |
| `host_experience_listings` | Extroly — Host Listings | [code.html](stitch_application_ui_redesign/host_experience_listings/code.html) | Phase 3 |
| `host_participant_management` | Extroly — Host Participant Management | [code.html](stitch_application_ui_redesign/host_participant_management/code.html) | Phase 3 |
| `host_payout_settings` | Extroly — Host Payout Settings | [code.html](stitch_application_ui_redesign/host_payout_settings/code.html) | Phase 3 |
| `host_reviews` | Extroly — Host Reviews | [code.html](stitch_application_ui_redesign/host_reviews/code.html) | Phase 3 |
| `host_schedule_management` | Extroly — Host Schedule Management | [code.html](stitch_application_ui_redesign/host_schedule_management/code.html) | Phase 3 |
| `host_verification_details` | Extroly — Host Verification | [code.html](stitch_application_ui_redesign/host_verification_details/code.html) | Phase 3 |
| `my_bookings` | Extroly — My Bookings | [code.html](stitch_application_ui_redesign/my_bookings/code.html) | Phase 3 |
| `booking_summary` | Extroly — Booking Summary | [code.html](stitch_application_ui_redesign/booking_summary/code.html) | Phase 3 |
| `booking_details` | Extroly — Booking Details | [code.html](stitch_application_ui_redesign/booking_details/code.html) | Phase 3 |
| `booking_confirmation` | Extroly — Booking Confirmation | [code.html](stitch_application_ui_redesign/booking_confirmation/code.html) | Phase 3 |
| `booking_cancel` | Extroly — Cancel Booking | [code.html](stitch_application_ui_redesign/booking_cancel/code.html) | Phase 3 |
| `payment_method` | Extroly — Payment Method | [code.html](stitch_application_ui_redesign/payment_method/code.html) | Phase 3 |
| `payment_processing` | Extroly — Payment Processing | [code.html](stitch_application_ui_redesign/payment_processing/code.html) | Phase 3 |
| `payment_success` | Extroly — Payment Success | [code.html](stitch_application_ui_redesign/payment_success/code.html) | Phase 3 |
| `payment_failed` | Extroly — Payment Failed | [code.html](stitch_application_ui_redesign/payment_failed/code.html) | Phase 3 |
| `refund_status` | Extroly — Refund Status | [code.html](stitch_application_ui_redesign/refund_status/code.html) | Phase 3 |
| `rate_host` | Extroly — Rate Host | [code.html](stitch_application_ui_redesign/rate_host/code.html) | Phase 2/3 |
| `rate_participants` | Extroly — Rate Participants | [code.html](stitch_application_ui_redesign/rate_participants/code.html) | Phase 2/3 |
| `rate_the_experience` | Extroly — Rate the Experience | [code.html](stitch_application_ui_redesign/rate_the_experience/code.html) | Phase 3 |
| `write_review` | Extroly — Write Review | [code.html](stitch_application_ui_redesign/write_review/code.html) | Phase 2/3 |
| `review_preview` | Extroly — Review Preview | [code.html](stitch_application_ui_redesign/review_preview/code.html) | Phase 2/3 |
| `review_submitted` | Extroly — Review Submitted | [code.html](stitch_application_ui_redesign/review_submitted/code.html) | Phase 2/3 |
| `my_reviews` | Extroly — My Reviews | [code.html](stitch_application_ui_redesign/my_reviews/code.html) | Phase 2/3 |

## 15. Invites, Referrals, Media & Shared System States

Media capture/upload and standard error/loading/offline UI states.

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `camera_capture` | Extroly — Camera Capture | [code.html](stitch_application_ui_redesign/camera_capture/code.html) | MVP |
| `image_picker` | Extroly — Image Picker | [code.html](stitch_application_ui_redesign/image_picker/code.html) | MVP |
| `image_crop` | Extroly — Image Crop | [code.html](stitch_application_ui_redesign/image_crop/code.html) | MVP |
| `image_preview` | Extroly — Image Preview | [code.html](stitch_application_ui_redesign/image_preview/code.html) | MVP |
| `photo_gallery` | Extroly — Photo Gallery | [code.html](stitch_application_ui_redesign/photo_gallery/code.html) | MVP |
| `media_preview` | Extroly — Media Preview | [code.html](stitch_application_ui_redesign/media_preview/code.html) | Phase 2 |
| `remove_image_confirmation` | Extroly — Remove Image Confirmation | [code.html](stitch_application_ui_redesign/remove_image_confirmation/code.html) | MVP |
| `upload_progress` | Extroly — Upload Progress | [code.html](stitch_application_ui_redesign/upload_progress/code.html) | MVP |
| `upload_failed` | Extroly — Upload Failed | [code.html](stitch_application_ui_redesign/upload_failed/code.html) | MVP |
| `initial_loading` | Extroly — Initial Loading | [code.html](stitch_application_ui_redesign/initial_loading/code.html) | MVP |
| `refreshing` | Extroly — Refreshing | [code.html](stitch_application_ui_redesign/refreshing/code.html) | MVP |
| `pagination_loading` | Extroly — Pagination Loading | [code.html](stitch_application_ui_redesign/pagination_loading/code.html) | MVP |
| `form_submission` | Extroly — Form Submitting | [code.html](stitch_application_ui_redesign/form_submission/code.html) | MVP |
| `success_confirmation` | Extroly — Success | [code.html](stitch_application_ui_redesign/success_confirmation/code.html) | MVP |
| `validation_error` | Extroly — Validation Error | [code.html](stitch_application_ui_redesign/validation_error/code.html) | MVP |
| `no_data` | Extroly — No Data | [code.html](stitch_application_ui_redesign/no_data/code.html) | MVP |
| `no_internet` | Extroly — No Internet | [code.html](stitch_application_ui_redesign/no_internet/code.html) | MVP |
| `server_unavailable` | Extroly — Server Unavailable | [code.html](stitch_application_ui_redesign/server_unavailable/code.html) | MVP |
| `maintenance_mode` | Extroly — Maintenance Mode | [code.html](stitch_application_ui_redesign/maintenance_mode/code.html) | MVP |
| `retry` | Extroly — Retry | [code.html](stitch_application_ui_redesign/retry/code.html) | MVP |
| `invite_friends` | Extroly — Invite Friends | [code.html](stitch_application_ui_redesign/invite_friends/code.html) | Phase 2 |
| `invite_contacts` | Extroly — Invite Contacts | [code.html](stitch_application_ui_redesign/invite_contacts/code.html) | Phase 2 |
| `invite_link` | Extroly — Invite Link | [code.html](stitch_application_ui_redesign/invite_link/code.html) | Phase 2 |
| `invite_landing` | Extroly — You’re Invited | [code.html](stitch_application_ui_redesign/invite_landing/code.html) | Phase 2 |
| `invite_accepted` | Extroly — Invite Accepted | [code.html](stitch_application_ui_redesign/invite_accepted/code.html) | Phase 2 |
| `qr_invite` | Extroly — QR Invite | [code.html](stitch_application_ui_redesign/qr_invite/code.html) | Phase 2 |
| `referral_rewards` | Extroly — Referral Rewards | [code.html](stitch_application_ui_redesign/referral_rewards/code.html) | Phase 3 |
| `referral_history` | Extroly — Referral History | [code.html](stitch_application_ui_redesign/referral_history/code.html) | Phase 3 |

## 16. Internal Operations & Admin Console

Internal moderation/ops tooling (minimal triage queue in MVP; full analytics suite Phase 2/3).

| Screen ID | HTML Title | Reference File | PRD Alignment |
| :--- | :--- | :--- | :--- |
| `admin_login` | Extroly Admin — Sign In | [code.html](stitch_application_ui_redesign/admin_login/code.html) | MVP Ops |
| `admin_dashboard` | Extroly Admin — Dashboard | [code.html](stitch_application_ui_redesign/admin_dashboard/code.html) | MVP Ops (Lean) |
| `report_management` | Extroly Admin — Report Management | [code.html](stitch_application_ui_redesign/report_management/code.html) | MVP Ops |
| `report_detail` | Extroly Admin — Report Detail | [code.html](stitch_application_ui_redesign/report_detail/code.html) | MVP Ops |
| `safety_incident_management` | Extroly Admin — Safety Incident Management | [code.html](stitch_application_ui_redesign/safety_incident_management/code.html) | MVP Ops |
| `user_management` | Extroly Admin — User Management | [code.html](stitch_application_ui_redesign/user_management/code.html) | MVP Ops |
| `user_profile_inspection` | Extroly Admin — User Profile Inspection | [code.html](stitch_application_ui_redesign/user_profile_inspection/code.html) | MVP Ops |
| `suspension_management` | Extroly Admin — Suspension Management | [code.html](stitch_application_ui_redesign/suspension_management/code.html) | MVP Ops |
| `banned_users` | Extroly Admin — Banned Users | [code.html](stitch_application_ui_redesign/banned_users/code.html) | MVP Ops |
| `activity_management` | Extroly Admin — Activity Management | [code.html](stitch_application_ui_redesign/activity_management/code.html) | MVP Ops |
| `activity_moderation` | Extroly Admin — Activity Moderation | [code.html](stitch_application_ui_redesign/activity_moderation/code.html) | MVP Ops |
| `admin_audit_logs` | Extroly Admin — Audit Logs | [code.html](stitch_application_ui_redesign/admin_audit_logs/code.html) | Phase 2 Ops |
| `community_management` | Extroly Admin — Community Management | [code.html](stitch_application_ui_redesign/community_management/code.html) | Phase 2 Ops |
| `analytics_dashboard` | Extroly Admin — Analytics Dashboard | [code.html](stitch_application_ui_redesign/analytics_dashboard/code.html) | Phase 2 Ops |
| `activity_analytics` | Extroly Admin — Activity Analytics | [code.html](stitch_application_ui_redesign/activity_analytics/code.html) | Phase 2 Ops |
| `user_growth_analytics` | Extroly Admin — User Growth Analytics | [code.html](stitch_application_ui_redesign/user_growth_analytics/code.html) | Phase 2 Ops |
| `notification_management` | Extroly Admin — Notification Management | [code.html](stitch_application_ui_redesign/notification_management/code.html) | Phase 2 Ops |
| `reviews_moderation` | Extroly Admin — Reviews Moderation | [code.html](stitch_application_ui_redesign/reviews_moderation/code.html) | Phase 2/3 Ops |
| `host_management` | Extroly Admin — Host Management | [code.html](stitch_application_ui_redesign/host_management/code.html) | Phase 3 Ops |
| `host_verification` | Extroly Admin — Host Verification | [code.html](stitch_application_ui_redesign/host_verification/code.html) | Phase 3 Ops |
| `user_verification_queue` | Extroly Admin — User Verification Queue | [code.html](stitch_application_ui_redesign/user_verification_queue/code.html) | Phase 3 Ops |
| `booking_analytics` | Extroly Admin — Booking Analytics | [code.html](stitch_application_ui_redesign/booking_analytics/code.html) | Phase 3 Ops |
| `revenue_analytics` | Extroly Admin — Revenue Analytics | [code.html](stitch_application_ui_redesign/revenue_analytics/code.html) | Phase 3 Ops |
| `system_settings` | Extroly Admin — System Settings | [code.html](stitch_application_ui_redesign/system_settings/code.html) | Phase 2 Ops |
