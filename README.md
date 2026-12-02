# MySpace ୨୧ — Your Life, Your Goals, Your Little World

\<p align="center">   \<strong>A personal productivity and lifestyle management platform.\</strong>   \<br/>   Organize your goals, manage your routines, track your progress, and bring different areas of your life together in one place. \</p>

\<p align="center">   \<a href="[https://myspace-kohl-delta.vercel.app/](https://myspace-kohl-delta.vercel.app/)">Live Demo\</a> •   \<a href="[https://github.com/SimranChawla03/myspace](https://github.com/SimranChawla03/myspace)">GitHub Repository\</a> •   \<a href="[https://myspace-t7io.onrender.com/api/health](https://myspace-t7io.onrender.com/api/health)">Backend API\</a> \</p>

---

## About the Project

**MySpace ୨୧** is a full-stack personal productivity and lifestyle application designed to help users organize their everyday lives through a single, centralized dashboard.

Instead of switching between multiple applications for tasks, habits, fitness, studying, finances, and personal goals, MySpace brings these activities together in one platform.

The application combines productivity tools with personal progress tracking in a clean, feminine, Pinterest-inspired interface featuring a soft pink and white visual identity.

**Tagline:** Your life, your goals, your little world.

## Features

### Productivity & Organization

- **Dashboard:** Centralized overview of daily activities and progress.
- **Task Management:** Create, organize, update, and track tasks.
- **Calendar:** Organize activities and important dates.
- **Daily History:** Review previous days, completed tasks, and unfinished work.
- **Daily Reset:** Manage daily tasks without losing previous-day records.
- **Quick Add:** Quickly add activities from the application interface.

### Personal Growth

- **Goals:** Set personal goals, track progress, and manage milestones.
- **Habits:** Build routines, record daily completion, and monitor streaks.
- **Vision Board:** Keep personal aspirations and inspiration organized.
- **Journal:** Maintain personal reflections and entries.
- **Rewards:** Track achievements and personal milestones.

### Lifestyle Management

- **Fitness:** Organize fitness activities and monitor progress.
- **Study Room:** Manage study-related activities.
- **Career:** Organize career development and professional goals.
- **Communication:** Practice and manage communication-related activities.
- **Self-Care:** Keep personal wellness activities organized.
- **Finance:** Manage financial records and export transactions as CSV.
- **Travel:** Organize travel-related plans.
- **Entertainment:** Keep entertainment activities organized.
- **Wishlist:** Maintain a list of desired items.

### Application Management

- User authentication and protected application access.
- Personalized settings and preferences.
- Notifications.
- Persistent PostgreSQL database storage.
- Responsive application interface.

## Tech Stack

| Layer               | Technologies            |
| ------------------- | ----------------------- |
| Frontend            | React, TypeScript, Vite |
| Styling             | Tailwind CSS            |
| Backend             | Node.js, Express.js     |
| Database            | PostgreSQL              |
| ORM                 | Prisma                  |
| Authentication      | JWT, bcrypt             |
| Data Visualization  | Recharts                |
| Frontend Deployment | Vercel                  |
| Backend Deployment  | Render                  |
| Database Hosting    | Neon PostgreSQL         |
| Version Control     | Git and GitHub          |

## Application Architecture

MySpace follows a client-server architecture.

```text
                 USER
                   |
                   v
          React + TypeScript
             (Vercel)
                   |
                   | HTTP / REST API
                   v
          Node.js + Express
              (Render)
                   |
                   v
             Prisma ORM
                   |
                   v
          PostgreSQL Database
               (Neon)
```

The frontend communicates with the backend through API requests. The Express backend handles application logic, authentication, and database operations using Prisma ORM.

PostgreSQL stores application data persistently.

## Live Deployment

| Component   | Platform        | Status    |
| ----------- | --------------- | --------- |
| Frontend    | Vercel          | Deployed  |
| Backend API | Render          | Deployed  |
| Database    | Neon PostgreSQL | Connected |

**Live Application:**
[https://myspace-kohl-delta.vercel.app/](https://myspace-kohl-delta.vercel.app/)

**Backend Health Check:**
[https://myspace-t7io.onrender.com/api/health](https://myspace-t7io.onrender.com/api/health)

**Database Health Check:**
[https://myspace-t7io.onrender.com/api/health/db](https://myspace-t7io.onrender.com/api/health/db)

## Getting Started Locally

Follow these instructions to run MySpace on your local machine.

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git
- Docker Desktop
- PostgreSQL (optional if using Docker)

### 1. Clone the Repository

```bash
git clone https://github.com/SimranChawla03/myspace.git
```

Navigate into the project:

```bash
cd myspace
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create your local `.env` file using the provided `.env.example` template.

Configure the required variables according to your local development setup.

Example:

```env
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DATABASE?schema=public"
JWT_SECRET="your-local-development-secret"
CLIENT_URL="http://localhost:5173"
```

**Important:** These are example values. Use your actual local PostgreSQL credentials and configuration. Never commit `.env` files or production secrets to GitHub.

### 4. Start PostgreSQL Using Docker

If you are using the provided Docker Compose configuration:

```bash
docker compose up -d
```

This starts the local PostgreSQL database container.

### 5. Generate Prisma Client

```bash
npm run prisma:generate
```

### 6. Initialize the Database

For a fresh local development database:

```bash
npx prisma db push --schema=server/prisma/schema.prisma
```

This synchronizes the Prisma schema with your configured PostgreSQL database.

**Warning:** Ensure `DATABASE_URL` points to your local development database before running this command.

### 7. Run the Application

Use the development scripts configured in `package.json` to start the frontend and backend.

The frontend and backend should be configured to communicate through the local API setup.

## Useful Commands

| Command                                                  | Purpose                      |
| -------------------------------------------------------- | ---------------------------- |
| `npm install`                                            | Install project dependencies |
| `npm run prisma:generate`                                | Generate Prisma Client       |
| `npm run build:client`                                   | Build the frontend           |
| `npm run build:server`                                   | Build the backend            |
| `npm run build`                                          | Build the application        |
| `npm run typecheck`                                      | Run TypeScript checks        |
| `npm test`                                               | Run automated tests          |
| `npx prisma studio --schema=server/prisma/schema.prisma` | Open Prisma Studio           |
| `docker compose up -d`                                   | Start local PostgreSQL       |

## Production Environment Variables

Configure production environment variables through the hosting platform's environment settings.

### Backend — Render

| Variable       | Description                               |
| -------------- | ----------------------------------------- |
| `NODE_ENV`     | Set to `production`                       |
| `DATABASE_URL` | Neon PostgreSQL connection string         |
| `JWT_SECRET`   | Secure secret used for JWT authentication |
| `CLIENT_URL`   | Deployed frontend origin                  |
| `PORT`         | Automatically provided by Render          |

Optional configuration:

- `JWT_EXPIRES_IN`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

### Frontend — Vercel

| Variable       | Value                                   |
| -------------- | --------------------------------------- |
| `VITE_API_URL` | `https://myspace-t7io.onrender.com/api` |

Never expose backend secrets in frontend environment variables.

## Deployment Configuration

### Frontend — Vercel

- Framework Preset: Vite
- Root Directory: `./`
- Build Command: `npm run build:client`
- Output Directory: `dist`
- Install Command: `npm install`

### Backend — Render

- Runtime: Node
- Build Command: `npm install --include=dev && npm run prisma:generate && npm run build:server`
- Start Command: `npm start`
- Health Check Path: `/api/health`

### Database — Neon

MySpace uses Neon PostgreSQL for its production database.

The Prisma schema is located at:

`server/prisma/schema.prisma`

## Testing & Verification

The project has undergone local development and pre-deployment verification.

Reported verification results:

- TypeScript checks completed successfully.
- Frontend production build completed successfully.
- Backend production build completed successfully.
- Automated tests: 20/20 passed across 8 test files.
- PostgreSQL integration tests covered Goals, Habits, Daily Reset, and application modules.
- Render API health check verified.
- Neon database connectivity verified.

## Project Structure

```text
myspace/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── store/
│   ├── hooks/
│   └── utils/
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── app.ts
│
├── public/
├── docker-compose.yml
├── vercel.json
├── render.yaml
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

## Future Improvements

Potential areas for further development include:

- Enhanced productivity analytics and visual reports.
- More personalized dashboard customization.
- Improved reminders and notification experiences.
- Additional integrations with external productivity services.
- Further improvements to accessibility and mobile responsiveness.

## Author

**Simran Chawla**

B.Tech — Computer Science and Engineering

GitHub: [@SimranChawla03](https://github.com/SimranChawla03)

---

\<p align="center">
&#x20; Made with ♡ for building a more organized life.
&#x20; \<br/>
&#x20; \<strong>MySpace ୨୧ — Your life, your goals, your little world.\</strong>
\</p>
