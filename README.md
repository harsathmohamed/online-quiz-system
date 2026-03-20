# QuizMaster Pro

**Roles:** Admin · Teacher · Student

## Setup (3 steps)

### Step 1 — Install
Open terminal in the `quiz` folder and run:
```
npm install
```

### Step 2 — Configure
```
copy .env.example .env        (Windows)
cp .env.example .env          (Mac/Linux)
```
Open `.env` and set your MySQL password:
```
DB_PASSWORD=your_mysql_password
```

### Step 3 — Database + Run
```
mysql -u root -p < backend/database.sql
npm run dev
```
Open: **http://localhost:5000**

---

## Demo Accounts
| Role    | Email              | Password     |
|---------|--------------------|--------------|
| Admin   | admin@quiz.com     | Password@123 |
| Teacher | teacher@quiz.com   | Password@123 |
| Student | student@quiz.com   | Password@123 |

---

## What each role can do

**Admin**
- View platform dashboard (users, quizzes, attempts stats)
- Manage all quizzes (create, edit, delete, toggle active)
- View all users
- View all student results

**Teacher**
- Dashboard with their quiz stats
- Create and manage their own quizzes
- Add questions with multiple choice options
- View results for their quizzes

**Student**
- Browse available quizzes
- Take quizzes with live countdown timer
- View score + detailed answer review
- Track personal results history

---

## Notes
- The app is a Single Page Application — everything runs through `http://localhost:5000`
- Do NOT open the HTML files directly in the browser — always use the server URL
- JWT tokens are stored in localStorage and expire after 24 hours
