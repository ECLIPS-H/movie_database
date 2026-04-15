# EntertainmentHub - Movie Database with User Authentication

A modern web application for discovering movies, TV shows, anime, and cartoons with a PostgreSQL-backed user authentication and comment system.

## Features

- 🎬 **Browse Content**: Explore thousands of movies, TV shows, anime, and cartoons via TVMaze API
- 🔍 **Search & Filter**: Advanced search with genre filtering and sorting options
- 👤 **User Authentication**: Register, login, and manage your account
- 📝 **Comments System**: Post comments and engage with the community (stored in PostgreSQL)
- 🖼️ **Profile Pictures**: Upload and manage your profile picture
- ⚙️ **Profile Management**: Update your display name, email, and bio
- 🌙 **Dark/Light Theme**: Toggle between dark and light modes

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Backend**: Node.js, Express.js
- **Database**: PostgreSQL (Neon)
- **Authentication**: JWT (JSON Web Tokens)
- **File Upload**: Multer

## Setup Instructions

### Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation

1. **Install Dependencies** (if not already done):
   ```bash
   npm install
   ```

2. **Environment Variables**:
   The `.env` file is already configured with the PostgreSQL database URL. You can modify it if needed:
   ```
   PORT=3000
   DATABASE_URL=postgresql://neondb_owner:npg_2SEJKvPBA5qD@ep-wandering-leaf-anc1n1ho-pooler.c-6.us-east-1.aws.neon.tech/neondb?sslmode=require
   JWT_SECRET=your-secret-key-change-in-production-12345
   ```

### Running the Application

1. **Start the Backend Server**:
   ```bash
   npm start
   ```
   The server will start on `http://localhost:3000`

2. **Open the Frontend**:
   Open `index.html` in your web browser. You can:
   - Double-click `index.html` to open it directly
   - Or use a local server like Live Server in VS Code

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user profile (requires auth)
- `PUT /api/auth/profile` - Update user profile (requires auth)
- `POST /api/auth/profile-picture` - Upload profile picture (requires auth)

### Comments
- `GET /api/comments` - Get all general comments
- `GET /api/comments/:showId` - Get comments for a specific show
- `POST /api/comments` - Create a new comment (requires auth)
- `POST /api/comments/:id/like` - Like a comment (requires auth)

## Database Schema

### Users Table
```sql
- id (SERIAL PRIMARY KEY)
- username (VARCHAR, UNIQUE, NOT NULL)
- email (VARCHAR, UNIQUE)
- password_hash (VARCHAR)
- display_name (VARCHAR)
- profile_picture (VARCHAR)
- bio (TEXT)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

### Comments Table
```sql
- id (SERIAL PRIMARY KEY)
- user_id (INTEGER, REFERENCES users)
- username (VARCHAR, NOT NULL)
- show_id (VARCHAR)
- content (TEXT, NOT NULL)
- likes (INTEGER, DEFAULT 0)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

## Usage Guide

### Creating an Account
1. Click the **"You"** tab in the top right corner
2. Switch to the **"Register"** tab
3. Fill in your username, email (optional), display name, and password
4. Click **"Register"**

### Logging In
1. Click the **"You"** tab
2. Enter your username and password
3. Click **"Login"**

### Posting Comments
1. Login to your account
2. Scroll to the comments section
3. Type your comment in the text area
4. Click **"Post Comment"**

### Managing Your Profile
1. Click the **"You"** tab
2. Update your display name, email, or bio
3. Click the camera icon on your profile picture to upload a new image
4. Click **"Save Changes"** to apply updates

## Security Features

- Passwords are hashed using bcrypt
- JWT tokens for authentication (7-day expiry)
- Protected routes require valid authentication
- File upload validation (images only, max 5MB)
- SQL injection protection via parameterized queries

## File Structure

```
movie_database/
├── index.html          # Main HTML file
├── styles.css          # Stylesheet
├── script.js           # Frontend JavaScript
├── server.js           # Backend Express server
├── .env                # Environment variables
├── package.json        # Node.js dependencies
├── uploads/            # Uploaded profile pictures (auto-created)
└── README.md           # This file
```

## Troubleshooting

### Server won't start
- Check if port 3000 is already in use
- Verify the database URL in `.env` is correct
- Ensure all dependencies are installed: `npm install`

### Can't post comments
- Make sure you're logged in
- Check if the backend server is running
- Open browser console for error messages

### Profile picture upload fails
- Ensure the `uploads` folder has write permissions
- Check that the image is under 5MB
- Use supported formats: JPEG, JPG, PNG, GIF

## Future Enhancements

- [ ] Password reset functionality
- [ ] Email verification
- [ ] Comment replies/nested comments
- [ ] Show-specific comment sections
- [ ] User activity history
- [ ] Admin moderation tools
- [ ] Social login (Google, Facebook)
- [ ] Two-factor authentication

## License

ISC

## Support

For issues or questions, please check the documentation or review the code comments.
