# Nakshatra Stays

Nakshatra Stays is a MERN hostel and co-living platform for Pune. Visitors can find a stay, compare rooms, request a tour and reserve a bed. Residents can manage bookings, pay rent, download receipts and raise service requests. Administrators and assigned property managers use a separate portal to manage inventory and operations.

The reference uses accommodation categories in its navigation, a lifestyle gallery, and listings that show location, price, amenities and a tour action together. Nakshatra Stays carries those discovery patterns into dedicated routes with original photography, a forest-green and warm-beige palette, a searchable inventory and a separate checkout. [Cohousy reference](https://www.cohousy.com/)

## Quick start

Use Node.js 24, npm and a MongoDB 8 replica set. You can use Docker, a local MongoDB installation or an Atlas development cluster.

1. Run `npm ci` from the workspace root.
2. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Set two different JWT secrets with at least 32 characters each. For example, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` twice.
3. For a local container, run `docker compose up -d mongo`. Use `mongodb://127.0.0.1:27017/staynest?replicaSet=rs0&directConnection=true` from the host. For a native installation, create a database directory, run `mongod --dbpath .data/mongo --replSet rs0 --bind_ip 127.0.0.1 --port 27017` in another terminal, and run `node scripts/init-replica.mjs` once. Keep the database local to your machine. For Atlas, put the cluster connection string in `MONGODB_URI`.
4. Set all four `SEED_*_PASSWORD` values before running `npm run seed`. Use a separate development database for the seed. Run `npm run dev` to start Vite on port 5173 and Express on port 5000.
5. Open [Nakshatra Stays locally](http://localhost:5173). Check [API readiness](http://localhost:5000/health/ready) if data fails to load.

`npm run demo` starts the Vite frontend by itself. During development the public catalogue can fall back to bundled fictional data when the API is unavailable. Account operations, booking, visit submission, upload and payment require the backend. The production build disables the fallback unless explicitly configured with `VITE_DEMO_PREVIEW=true`.

### Demo accounts

| Role             | Email                                          | Password source          |
| ---------------- | ---------------------------------------------- | ------------------------ |
| Administrator    | `admin@staynest.example` or `SEED_ADMIN_EMAIL` | `SEED_ADMIN_PASSWORD`    |
| Property manager | `manager@staynest.example`                     | `SEED_MANAGER_PASSWORD`  |
| Resident         | `resident@staynest.example`                    | `SEED_RESIDENT_PASSWORD` |
| Customer         | `customer@staynest.example`                    | `SEED_CUSTOMER_PASSWORD` |

The seed creates 12 fictional properties across eight Pune localities, 20 residents, room and bed records, illustrative reviews, payments, invoices, service requests, amenities, FAQs and gallery entries. The manager is assigned to the first three demo properties. Demo emails use the reserved `.example` domain, so use an account with a real address to test mail delivery.

### Clear development data

Run `npm run db:clear -w server` to remove demo activity linked to demo resident accounts: bookings, payments, rent invoices, service requests, reviews, and any booking-linked emails or reservations. It preserves all user accounts, inventory/catalog data, and unrelated demo records. The command previews matches and proceeds only after you type the exact database name. It refuses to run when `NODE_ENV=production`.

## Configuration

The public catalogue lists Kranti Park Lane, Kharadkar Park and Swami Samarth Colony in Raghoba Patil Nagar, Kharadi, with branch directions and shared supplied photography. Run `node server/src/branches.js` to update an existing development database without reseeding bookings or accounts. It initializes sample availability with one room per rate category per branch. Use the admin property and room editors to record verified stock and deposit terms before offering live reservations.

Booking confirmations include the branch, room, move-in and move-out dates, and the confirmed number of months or nights. The system queues emails for the customer’s sign-in address and `BOOKING_ADMIN_EMAIL`. Use `same-as-sender` to route the admin copy to the SMTP sign-in mailbox, or leave the setting blank to use the administrator accounts’ email addresses. When both recipients resolve to one mailbox, Nakshatra Stays sends one confirmation.

The customer's booking confirmation includes a PDF invoice with the initial rent charge, deposit, fees, and the payment status and balance at the time of sending. Any later monthly rent invoices are listed separately in the resident portal.

### Gmail SMTP

Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, your full sending address as `SMTP_USER`, and your Google App Password as `SMTP_PASS` in the ignored local `server/.env` file. Leave `SMTP_FROM` blank to use the Gmail sign-in address. Set `BOOKING_ADMIN_EMAIL=same-as-sender` to receive admin copies in the same mailbox. Google requires 2-Step Verification for an App Password. [Google App Password instructions](https://support.google.com/mail/answer/185833?hl=en)

Run `npm run mail:verify -w server` to check the connection and authentication without sending an email. Restart the Nakshatra Stays API after setting the credentials so it can process queued confirmations.

On Windows, `npm run mail:configure -w server` prompts for the address and masks the App Password. It saves the Gmail settings to this workspace’s `server/.env` without printing the password.

| Setting                                                                | Purpose                                                                                                                                                                                            |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`, `NODE_ENV`, `MONGODB_URI`                                      | API port, runtime and MongoDB connection. Production startup requires a replica set or a sharded cluster.                                                                                          |
| `CLIENT_URL`, `PUBLIC_SITE_URL`                                        | The frontend origin and public canonical site URL. Prefer a same-origin reverse proxy for the API.                                                                                                 |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`                              | Independent signing secrets. Access sessions expire after 15 minutes and refresh sessions rotate on use.                                                                                           |
| `COOKIE_SAMESITE`, `TRUST_PROXY`                                       | Defaults to `lax` with no trusted proxy. Set the hop count for your HTTPS reverse proxy. For a truly cross-site frontend use `none` and HTTPS, subject to browser third-party cookie restrictions. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`        | SMTP delivery for verification, password resets, visits and booking messages. Use port 465 for implicit TLS.                                                                                       |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary image uploads from the management editor.                                                                                                                                               |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`    | Razorpay API and webhook credentials. Use separate test and live credentials. Configure automatic capture and the payment and refund events listed in the API documentation.                       |
| `MOCK_PAYMENTS`                                                        | Enable with `true` for development only. Checkout is explicitly labeled and no money is charged. Production refuses to start with mock payments enabled.                                           |
| `BRAND_NAME`, `VITE_BRAND_NAME`                                        | Server email and receipt branding, and frontend branding.                                                                                                                                          |
| `VITE_API_URL`, `VITE_SITE_URL`, `API_PROXY_TARGET`                    | Frontend API base, metadata origin and local Vite proxy target.                                                                                                                                    |
| `VITE_WHATSAPP_NUMBER`                                                 | Optional fallback WhatsApp number with country code. The management Settings editor takes precedence.                                                                                              |

## Checks

- `npm run lint` checks JavaScript and JSX.
- `npm run build` validates the backend JavaScript and builds/splits the production frontend. The backend has no compilation step; run `npm run build -w server` to lint its source.
- `npm test` runs Vitest and Jest. Set `TEST_MONGODB_URI` to a local or CI replica set to run the database-backed integration tests. When omitted, Jest reports those tests as skipped.
- On PowerShell, set `$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017/admin?replicaSet=rs0&directConnection=true'` before testing. The suite creates and removes only its own randomly named test database.
- Integration coverage includes registration and refresh, role and property assignment checks, inventory and filtering, conflicting holds, expiry, payment signatures and duplicate webhooks, receipt ownership, service requests, visits, exports and MongoDB dashboard metrics.

## Deploy

### Move an existing local database to Atlas

1. [Open MongoDB Atlas](https://cloud.mongodb.com/) and create or select a cluster. Create a database user with `readWrite` access to `nakshatra_stays`, and allow the IP address of the machine that will connect to Atlas. In **Connect → Drivers**, copy the MongoDB connection string and replace the password placeholder. [Atlas connection guide](https://www.mongodb.com/docs/atlas/driver-connection/)
2. On Windows, run `npm.cmd run atlas:configure -w server` and enter the Atlas connection string at the masked prompt. This saves it as `ATLAS_MONGODB_URI` in the ignored `server/.env` file. Leave `MONGODB_URI` pointing to the local database while preparing the copy.
3. Run `npm run atlas:check -w server` to verify access and see how much data is ready to copy. Stop the API before the final copy so no new bookings or account changes go to the local database during migration. Keep the local MongoDB process running.
4. Run `npm run atlas:copy -w server` to copy and verify the data and indexes. The copy preserves MongoDB IDs and references and checks for conflicting destination records before writing.
5. After verification, save the original local URI privately, set `MONGODB_URI` to the saved Atlas connection string and restart the API. Check [API readiness](http://localhost:5000/health/ready) and verify existing bookings in the dashboard.

### Render with MongoDB Atlas

The Blueprint in `render.yaml` deploys the single-origin application. Set Atlas credentials in `MONGODB_URI`, allow the Render service to reach Atlas, and configure your HTTPS hostname in `CLIENT_URL` and `PUBLIC_SITE_URL`. Add SMTP, Cloudinary and Razorpay credentials in the environment. The Express server serves the Vite build, React Router deep links, health checks, `sitemap.xml`, and server-rendered public page summaries and metadata. Set the Razorpay webhook URL to `https://your-domain/api/v1/payments/webhook`.

### Docker and Nginx

`docker compose --profile app up --build` starts a local evaluation stack at port 8080 and uses `server/.env`. The included MongoDB container and Compose defaults are for local evaluation. To host on EC2, use a managed replica set, remove the local database dependency, set `NODE_ENV=production`, turn off mock payments, and put HTTPS in front of Nginx. Deploy the frontend and API from the two Dockerfiles. Nginx forwards the API and sitemap and provides a fallback to `index.html` for React Router.

### Vercel frontend

Import the repository root and use the included `vercel.json`. Set `VITE_SITE_URL` to the public URL. Proxy `/api/v1/*` to the deployed Express service using a Vercel external rewrite placed before the SPA fallback, or configure `VITE_API_URL` and an HTTPS API hostname under the same registrable domain. For provider-independent server HTML and crawler metadata, use the single-origin Express deployment or proxy public HTML requests to it. Provide valid CORS origins and verify cookies with your production hostnames.

GitHub Actions installs from the lockfile, builds, checks lint and tests against MongoDB. The manually triggered Render deployment workflow uses an environment-protected `RENDER_DEPLOY_HOOK` secret.

## Reference material

- [Versioned API reference and payment events](docs/API.md)
- [MongoDB data model and reservation rules](docs/DATABASE.md)
- [Implementation checklist](IMPLEMENTATION.md)
- [Website photography and prompts](docs/ASSETS.md)
