# Live Quiz App

A responsive, real-time quiz application where admins can create and manage quiz questions, participants can answer live, and a dynamic leaderboard tracks scores in real-time.

## Features

✨ **Admin Panel**
- Add/edit/delete quiz questions
- Set correct answers
- Control quiz start/stop
- Monitor participant responses

🎯 **Participant Interface**
- Clean, responsive interface for answering questions
- Real-time feedback on answers
- View current leaderboard
- Support/help messaging

📊 **Leaderboard**
- Real-time score updates
- Ranking display
- Performance history

💬 **Support**
- Built-in help system
- FAQ section
- Contact/feedback form

## Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

3. Open in browser:
- Admin Panel: `http://localhost:3000/admin.html`
- Participant: `http://localhost:3000/participant.html`

## Project Structure

```
.
├── public/
│   ├── index.html          # Home/landing page
│   ├── admin.html          # Admin dashboard
│   ├── participant.html    # Participant quiz interface
│   ├── style.css           # Global styles
│   └── client.js           # Frontend logic
├── server.js               # Express & Socket.io server
├── package.json            # Dependencies
└── README.md               # This file
```

## Technology Stack

- **Backend**: Node.js, Express.js, Socket.io
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Real-time Communication**: WebSocket (Socket.io)

## Usage

### For Admins
1. Go to Admin Panel
2. Add questions with options and correct answer
3. Click "Start Quiz" to begin
4. Monitor participant answers in real-time
5. Click "End Quiz" when complete

### For Participants
1. Enter your name to join
2. Wait for quiz to start
3. Select your answer from the options
4. Submit and view your position on the leaderboard
5. Access help/support if needed

## Support

For help or issues, visit the Support section in the app or contact the administrator.

---

**Version**: 1.0.0
