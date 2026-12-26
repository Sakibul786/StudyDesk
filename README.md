# StudyDesk

**A personal study planner with email-verified registration and a staff dashboard.**

![React 19](https://img.shields.io/badge/React-19-103e38?logo=react)
![Django 5.2](https://img.shields.io/badge/Django-5.2-12684f?logo=django&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-336791?logo=postgresql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-493863?logo=jsonwebtokens)

[Quick start](#quick-start) · [Email verification](#email-verification) · [API reference](#api-reference) · [Testing](#testing) · [Troubleshooting](#troubleshooting)

Students can plan a study session, check off completed tasks and pick up where they left off. Staff can manage account access while each student's task list stays private.

| Student dashboard | Staff dashboard |
| --- | --- |
| Add, rename and delete tasks | Search members by username or email |
| Mark tasks complete or reopen them | View account status and active member totals |
| Track completed tasks against the full list | Disable or restore access for regular accounts |

## How it works

React Router handles navigation. During development, Vite forwards requests under `/api/` to Django REST Framework. Django checks permissions and uses its ORM to read and write PostgreSQL records.

```mermaid
sequenceDiagram
    participant U as Student
    participant R as React
    participant D as Django API
    participant P as PostgreSQL
    U->>R: Submit signup form
    R->>D: POST /api/send-code/
    D->>P: Store code hash and timestamp
    D-->>U: Send code by email or show in dev console
    U->>R: Enter six-digit code
    R->>D: POST /api/register/
    D->>P: Create user and delete valid code
    D-->>R: Account created
    R->>D: POST /api/login/
    D-->>R: Access and refresh tokens
    R->>D: GET /api/tasks/ with access token
    D-->>R: Student's own tasks
```

**Verification happens once, at signup.** Returning users and staff sign in with their username and password.

## Quick start

These commands use Windows PowerShell. Start with Python 3.12 or 3.13, Node.js 22.12+ or 24, npm, Git and a running PostgreSQL server. The examples use PostgreSQL on port `5433`. Change it to `5432` if that is where your server listens.

### 1. Clone the repository

```powershell
git clone https://github.com/Sakibul786/StudyDesk.git
cd StudyDesk
```

The repository root contains `backend/` and `frontend/`. If you already have the project, open that directory and keep your existing `.env` and virtual environment.

### 2. Create a local database

Connect to the `postgres` database as a PostgreSQL administrator in pgAdmin. Run each statement separately with auto-commit enabled. Replace the password placeholder before running the first statement.

```sql
CREATE ROLE desk_user LOGIN PASSWORD 'replace_with_a_local_password';
CREATE DATABASE studydesk OWNER desk_user;
```

Skip this step if the role and database already exist.

### 3. Configure Django

From the repository root, open **Terminal 1**.

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
cd backend
python -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
python -c "import secrets; print(secrets.token_hex(40))"
```

For a new installation, paste the generated key into `backend/.env` and enter the database password you chose above. Keep this file out of Git.

```dotenv
SECRET_KEY=replace_with_generated_key
DB_NAME=studydesk
DB_USER=desk_user
DB_PASSWORD=replace_with_a_local_password
DB_HOST=127.0.0.1
DB_PORT=5433
MAIL_MODE=console
```

Apply the migrations, create your first staff account and start the API. Skip `createsuperuser` if you already have an admin account.

```powershell
python manage.py check
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Leave this terminal running. The API listens on `http://127.0.0.1:8000`.

### 4. Start React

Open **Terminal 2** at the repository root.

```powershell
cd frontend
npm ci
npm run dev
```

Open [StudyDesk](http://127.0.0.1:5173/). On later runs, start both servers again. You can skip the installation commands unless dependencies change.

### 5. Try the two dashboards

1. Open [Register](http://127.0.0.1:5173/register). Enter a new username, email and password, then choose **Send code**.
2. In console mode, read the code in Terminal 1. Enter it in the browser and select **Verify & create account**.
3. Add a task called *Practice DRF serializers*. Mark it complete and reload the page to check that the change persists.
4. Sign out and use your Django superuser credentials on the [login page](http://127.0.0.1:5173/login). Open [Admin](http://127.0.0.1:5173/admin) to find the new account.

## Email verification

| Setting | Behavior |
| --- | --- |
| `MAIL_MODE=console` | Prints the email in the Django terminal. Useful for local testing without an email account. |
| `MAIL_MODE=gmail` | Sends email through Gmail SMTP using TLS on port 587. |
| Code lifetime | 5 minutes |
| Resend delay | 60 seconds. A successful resend replaces the previous code. |
| Incorrect attempts | After 5 incorrect codes, request a new one. |

For real delivery, enable Google 2-Step Verification and create a [Google App Password](https://myaccount.google.com/apppasswords) if your account supports it. Update the existing `MAIL_MODE` line and add the two Gmail variables in `backend/.env`.

```dotenv
MAIL_MODE=gmail
GMAIL_USER=your-address@gmail.com
GMAIL_APP_PASSWORD=replace_with_app_password
```

Restart Django after saving. Use a dedicated app password and keep it private. Gmail sending limits apply.

## API reference

The development API base URL is `http://127.0.0.1:8000/api/`. Include the trailing slash on every endpoint. Authenticated requests use `Authorization: Bearer <access_token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `send-code/` | Public | Validate username, email and password, then send a code |
| POST | `register/` | Public | Submit the same fields plus `code` to create an account |
| POST | `login/` | Public | Exchange username and password for a JWT pair |
| POST | `refresh/` | Refresh token | Get a new access token |
| POST | `logout/` | Refresh token | Blacklist the submitted refresh token |
| GET | `me/` | Signed in | Read the current profile and staff flag |
| GET, POST | `tasks/` | Signed in | List personal tasks or create one |
| GET, PUT, PATCH, DELETE | `tasks/{id}/` | Owner | Read, replace, edit or remove a task |
| GET | `members/` | Staff | List accounts |
| PATCH | `members/{id}/` | Staff | Change `is_active` for a regular account |

### Example request

To complete task 7, send the following request with the owner's access token.

```http
PATCH /api/tasks/7/ HTTP/1.1
Host: 127.0.0.1:8000
Authorization: Bearer <access_token>
Content-Type: application/json

{"done": true}
```

The server assigns the owner when a task is created. Another user requesting the same task receives `404`, even if that user is a staff member.

## Code map

| Start here | What to look for |
| --- | --- |
| [Auth.jsx](frontend/src/Auth.jsx) | Form submission, resend timer and verification screen |
| [api.js](frontend/src/api.js) | Fetch requests, token storage and retry after expiry |
| [main.jsx](frontend/src/main.jsx) | Session restoration and role-based routing |
| [Dashboard.jsx](frontend/src/Dashboard.jsx) | Task updates, progress and member search |
| [urls.py](backend/config/urls.py) | URL patterns and the DRF task router |
| [signup.py](backend/desk/signup.py) | Code delivery, expiry checks and account creation |
| [serializers.py](backend/desk/serializers.py) | Input validation and fields exposed by the API |
| [models.py](backend/desk/models.py) | Task ownership and verification records |
| [views.py](backend/desk/views.py) | Owner filtering and staff permissions |

## Testing

Run the [Django test suite](backend/desk/tests.py) from `backend/` with the virtual environment active. Django creates a separate test database. Use a local test role with permission to create databases.

```powershell
python manage.py test
```

The tests cover registration, invalid and expired codes, resend limits, failed email delivery, JWT refresh and logout, task isolation and staff permissions.

From `frontend/`, check the React production build.

```powershell
npm run build
```

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `404` at port 8000 | Open the React app on port 5173. Django serves the API under `/api/`. |
| `401` at `/api/me/` | Expected when the request has no valid access token. |
| Connection refused on port 5173 | Start Vite in Terminal 2 and leave it running. |
| “Check the Django server.” | Check Terminal 1 for errors and try [the profile endpoint](http://127.0.0.1:8000/api/me/). |
| No email arrives | Check `MAIL_MODE`, restart Django and check the spam folder. In console mode, read Terminal 1. |
| PostgreSQL connection fails | Confirm the database name, password, role and server port in `backend/.env`. |

## Before deployment

This project is configured for local learning. The access token stays in memory for 5 minutes and the refresh token is stored in the tab's `sessionStorage` for up to 8 hours. Logout clears local tokens and blacklists the refresh token. An issued access token can remain valid until it expires.

Before public deployment, disable debug mode, configure allowed hosts and HTTPS, replace the Vite development proxy with production routing, and review token storage, email delivery and rate limiting.

---

Built by **[Md. Sakibul Hoque](https://github.com/Sakibul786)** · [StudyDesk on GitHub](https://github.com/Sakibul786/StudyDesk)
