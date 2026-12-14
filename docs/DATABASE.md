# MongoDB model

The Mongoose schemas in `server/src/models.js` define the field-level contract. Relationships use ObjectIds. Timestamps are set on every model. Currency fields are validated integer paise.

| Collections                               | Purpose and indexes                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users, RefreshSessions                    | Unique email identity, bcrypt hashes, role and property assignments. Hashed refresh JWTs use a unique index and expiry TTL.                                                           |
| Properties, Amenities, Rooms, Beds        | Published catalogue, amenity definitions and individual bed stock. Slugs, room numbers within a property and bed numbers within a room use unique indexes.                            |
| Bookings, Reservations                    | Resident, property, room, bed, dates and price snapshot. Indexes support ownership, interval checks and expiry. Reservations carry a TTL index; bookings retain history after expiry. |
| Payments, RentInvoices, WebhookEvents     | Unique order and provider payment IDs, a payment per booking or invoice, recurring due dates, payment status and deduplicated provider events.                                        |
| VisitRequests, Enquiries, ServiceRequests | Contact and resident workflows. The visit slot unique partial index protects approved or rescheduled visits. Service requests include status, priority, assignment and history.       |
| Reviews, Gallery, FAQs, Testimonials      | Verified review records per booking and published website content.                                                                                                                    |
| Announcements, Events, Notifications      | Global or property-scoped community content and private notifications.                                                                                                                |
| AuditLogs, Settings                       | Administrative action records and configurable contact information.                                                                                                                   |

## Reservation consistency

Booking dates form a half-open range `[start, end)`. Monthly stays clamp month-end dates, so January 31 plus one month lands on the last day of February. A hold counts as occupied for overlapping dates only while its expiry is in the future. Confirmed and checked-in stays also block overlapping dates.

Booking creation selects a free bed and increments its revision inside a MongoDB transaction. Concurrent attempts to write the same bed are retried by the transaction driver against a fresh snapshot. Confirmation acquires the same bed lock, verifies expiry and checks for conflicting stays before writing the booking, rent invoices and notification. Room capacity and bed blocking also write the bed record. Payment confirmations and supported webhook deliveries are processed in transactions. A captured charge for an unavailable stay is recorded for a refund instead of reallocating the bed.
