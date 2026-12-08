# 🎬 Lora Movies

### Discover. Watch. Match.

**Lora Movies** is a modern movie discovery and social matching platform built with Ionic, Angular, Firebase, and The Movie Database (TMDB) API.

The platform allows users to explore movies, manage their personal favorites, customize their profiles, and discover people who share similar cinematic interests through an intelligent movie recommendation and matching system.

---

## 📌 Table of Contents

- [Project Overview](#-project-overview)
- [Main Features](#-main-features)
- [Technology Stack](#-technology-stack)
- [Application Architecture](#-application-architecture)
- [Matching Algorithm](#-matching-algorithm)
- [Database Structure](#-database-structure)
- [Project Requirements](#-project-requirements)
- [Installation](#-installation)
- [Environment Configuration](#-environment-configuration)
- [Firebase Configuration](#-firebase-configuration)
- [Running the Application](#-running-the-application)
- [Testing and Build](#-testing-and-build)
- [Security](#-security)
- [Project Roadmap](#-project-roadmap)
- [Future Improvements](#-future-improvements)
- [Contributors](#-contributors)
- [License](#-license)

---

## 🎯 Project Overview

Lora Movies is designed to provide more than a traditional movie catalog.

It combines movie discovery, personal collections, user profiles, and social interaction into one platform.

Users can explore movies using real-time information from TMDB, create their own favorite movie collections, and discover other users with similar tastes.

The platform also includes an administration dashboard for managing movies and users.

### Project Objectives

- Provide an intuitive movie discovery experience.
- Allow users to organize their favorite movies.
- Build personalized user profiles.
- Identify users with similar cinematic preferences.
- Provide administration tools for platform management.
- Deliver a responsive experience across mobile and desktop devices.

---

## ✨ Main Features

### 1. Movie Discovery

- Browse movies using the TMDB API.
- Explore popular and trending movies.
- Search movies by title.
- Filter movies by genre.
- View detailed movie information.
- Explore movie descriptions and ratings.
- Discover movie cast and crew.
- Browse similar movies.
- Navigate through movie results using pagination.

### 2. Movie Details

Each movie has a dedicated details page containing:

- Movie title and overview.
- Poster and backdrop.
- Release date.
- Runtime.
- Rating.
- Genres.
- Cast and actors.
- Crew information.
- Similar movie recommendations.

### 3. Authentication

Firebase Authentication provides user account management.

Features include:

- User registration.
- User login.
- User logout.
- Authentication persistence.
- Protected application routes.
- User account status verification.

### 4. User Profile Management

Users can manage their personal information.

Profile features:

- First name.
- Last name.
- Age.
- Email address.
- Profile photo using an image URL.
- Profile information updates.

Profile information is stored in Cloud Firestore.

### 5. Favorite Movies

Users can create and manage their personal movie collections.

Features:

- Add movies to favorites.
- Remove movies from favorites.
- Display favorite movies.
- Synchronize favorites with Firestore.
- Prevent duplicate favorite entries.
- Access personal favorites after authentication.

### 6. Administration Dashboard

The administration dashboard provides management tools for platform administrators.

Features:

- Dedicated administration interface.
- Dashboard statistics.
- Display registered users.
- Manage user account status.
- Activate and deactivate users.
- Add movies to the application database.
- Delete movies from the application database.

**Important:** User deactivation through the application uses the Firestore `isActive` field. It does not necessarily disable the Firebase Authentication account itself.

### 7. Intelligent User Matching

Lora Movies includes a movie-preference matching system.

The objective is to identify users who share similar cinematic interests.

Matching criteria:

- Favorite movies.
- Movie genres.
- Favorite actors.
- Movie release years.

Features:

- Calculate user similarity scores.
- Display compatible users.
- Show shared movies and interests.
- Display matching percentages.
- Exclude the currently authenticated user.
- Exclude inactive users.
- Respect matching visibility preferences.
- Display only matches with a score strictly greater than 75%.

---

## 🛠 Technology Stack

| Category | Technologies |
|---|---|
| Frontend Framework | Angular |
| Mobile Framework | Ionic |
| Programming Language | TypeScript |
| Mobile Runtime | Capacitor |
| Movie Database | TMDB API |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Styling | HTML, SCSS, CSS |
| Testing | Jasmine, Karma, Playwright |
| Version Control | Git & GitHub |
| Development Environment | Visual Studio Code |

### External Services

- **TMDB:** Movie information, genres, posters, cast and recommendations.
- **Firebase Authentication:** User authentication.
- **Cloud Firestore:** User profiles, favorites, movie records and application data.

---

## 🏗 Application Architecture

The project follows a modular Angular architecture.

```text
lora-movies/
│
├── src/
│   └── app/
│       │
│       ├── core/
│       │   └── firebase.ts
│       │
│       ├── guards/
│       │   ├── auth.guard.ts
│       │   ├── guest.guard.ts
│       │   └── admin.guard.ts
│       │
│       ├── models/
│       │   ├── movie.model.ts
│       │   ├── user-profile.model.ts
│       │   ├── favorite-movie.model.ts
│       │   └── matching.model.ts
│       │
│       ├── pages/
│       │   ├── home/
│       │   ├── login/
│       │   ├── register/
│       │   ├── movie-details/
│       │   ├── favorites/
│       │   ├── profile/
│       │   ├── admin/
│       │   └── matching/
│       │
│       ├── services/
│       │   ├── auth.service.ts
│       │   ├── movie.service.ts
│       │   ├── profile.service.ts
│       │   ├── favorite.service.ts
│       │   ├── matching.service.ts
│       │   └── admin.service.ts
│       │
│       ├── shared/
│       │
│       └── app.routes.ts
│
├── functions/
│
├── public/
│
├── scripts/
│
├── firebase.json
├── firestore.rules
├── storage.rules
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

*Note: The architecture above represents the main application organization. Actual filenames and optional folders should be checked against the current repository.*

---

## 🧠 Matching Algorithm

The matching system calculates similarity between users based on their movie preferences.

### Matching Criteria

| Criterion | Weight |
|---|---:|
| Favorite Movies | 40% |
| Genres | 30% |
| Actors | 20% |
| Release Years | 10% |
| **Total** | **100%** |

### Jaccard Similarity

The Jaccard similarity coefficient is used to compare sets of preferences.

Formula:

\[
J(A,B)=\frac{|A\cap B|}{|A\cup B|}
\]

Where:

- A represents the preferences of the first user.
- B represents the preferences of the second user.
- Intersection represents shared preferences.
- Union represents all unique preferences.

### Final Matching Score

\[
Score = 100 \times
(0.40M + 0.30G + 0.20A + 0.10Y)
\]

Where:

- M = Movie similarity.
- G = Genre similarity.
- A = Actor similarity.
- Y = Release year similarity.

### Matching Threshold

Only users satisfying the following condition are displayed:

\[
Score > 75\%
\]

The system must handle missing data, empty collections, and incomplete movie information without generating artificial similarity scores.

---

## 🗄 Database Structure

Lora Movies uses Cloud Firestore to store application data.

### Users Collection

```text
users/
  └── {uid}/
       ├── uid
       ├── firstName
       ├── lastName
       ├── age
       ├── email
       ├── photoUrl
       ├── role
       ├── isActive
       ├── matchingEnabled
       ├── createdAt
       └── updatedAt
```

### Favorites Subcollection

```text
users/
  └── {uid}/
       └── favorites/
            └── {movieId}/
                 ├── movieId
                 ├── title
                 ├── posterPath
                 ├── backdropPath
                 ├── releaseDate
                 ├── voteAverage
                 └── addedAt
```

### Movies Collection

The application can maintain a separate collection for movies managed by administrators.

Movie information can include:

- TMDB movie ID.
- Movie title.
- Poster.
- Release date.
- Genres.
- Movie metadata.

The exact collection name and document fields should follow the implementation in the repository.

---

## 📋 Project Requirements

Before installing the project, make sure you have:

- Node.js compatible with the project's dependencies.
- npm.
- Angular CLI.
- Ionic CLI.
- Firebase account.
- TMDB account and API access token.
- Git.
- Visual Studio Code.

---

## ⚙️ Installation

### 1. Clone the Repository

```bash
git clone https://github.com/guesmi-wassim/lora-Movies.git
```

### 2. Navigate to the Project

```bash
cd lora-Movies
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create your local `.env` file using `.env.example` as a reference.

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

---

## 🔑 Environment Configuration

Lora Movies uses environment configuration for external API access.

Example `.env.example`:

```env
# TMDB Configuration
TMDB_API_URL=https://api.themoviedb.org/3
TMDB_API_READ_ACCESS_TOKEN=YOUR_TMDB_READ_ACCESS_TOKEN
TMDB_IMAGE_BASE_URL=https://image.tmdb.org/t/p
```

Replace the placeholder with your own TMDB Read Access Token.

**Important:**

- Never commit your real `.env` file.
- Keep `.env` in `.gitignore`.
- Do not publish private credentials.
- Angular frontend configuration values are visible to users in the browser bundle. A frontend API token must not be treated as a private secret.

---

## 🔥 Firebase Configuration

### 1. Create a Firebase Project

Open:

https://console.firebase.google.com/

Create a Firebase project and register a Web Application.

### 2. Enable Authentication

Navigate to:

Firebase Console → Authentication → Sign-in method.

Enable:

- Email/Password authentication.

### 3. Create Firestore Database

Navigate to:

Firebase Console → Firestore Database.

Create a database and configure the security rules.

### 4. Configure Firebase

Add your Firebase application configuration to the existing Firebase configuration file.

### 5. Firestore Security Rules

Configure rules to protect:

- User profiles.
- Favorite movies.
- Administrative operations.
- User account status.
- Matching preferences.

Never rely only on frontend route guards for security.

### 6. Firebase Billing

The project is intended to use Firebase Spark where possible.

Cloud Functions deployment and some other Firebase services may require a billing-enabled project. Check the current implementation and service requirements before enabling Blaze.

---

## 🚀 Running the Application

Start the Ionic development server:

```bash
npx ionic serve
```

The application will be available at the local development URL displayed in the terminal.

For mobile development, Capacitor can be used to build and run the application on supported platforms.

---

## 🧪 Testing and Build

### Run Unit Tests

```bash
npm test
```

### Run ESLint

```bash
npm run lint
```

### Build the Application

```bash
npx ng build
```

Run these commands before creating a pull request.

*Note: Available scripts depend on the current `package.json` configuration.*

---

## 🔐 Security

Security is an important part of Lora Movies.

The application follows these principles:

- Firebase Authentication for user identity.
- Firestore Security Rules for database access.
- Protected application routes.
- User-specific access to personal favorites.
- Restricted administrative permissions.
- No Firebase Admin SDK private credentials in frontend code.
- No public access to private user information.
- Matching visibility controlled by user preferences.

The administrator role must only be assigned through a trusted administrative process. Users must never be able to grant themselves administrative privileges through the application.

---

## 🗺 Project Roadmap

| Phase | Description | Status |
|---|---|---|
| Phase 1 | Project Initialization & UI | Completed |
| Phase 2 | TMDB Movie Integration | Implemented |
| Phase 3 | Firebase Authentication | Implemented |
| Phase 4 | User Profile & Favorites | Implemented |
| Phase 5 | Administration Dashboard | Implemented |
| Phase 6 | Intelligent User Matching | Implemented |
| Phase 7 | Testing & Optimization | Planned |
| Phase 8 | Final Documentation & Delivery | Planned |

---

## 🚀 Future Improvements

Potential improvements for future versions:

- Personalized movie recommendations.
- Advanced movie filtering.
- Watchlist management.
- User-to-user interactions.
- Movie reviews and ratings.
- Notifications.
- Advanced matching recommendations.
- Improved administration analytics.
- Enhanced mobile experience.

---

## 👨‍💻 Contributors

**Wassim Guesmi** — Data Science Student

🔗 Connect With Me

💼 LinkedIn: Wassim Guesmi

🐙 GitHub: @guesmi-wassim

🎬 Project: Lora Movies Repository

Feel free to connect with me, explore the project, and share your feedback!

---

## 📄 License

This project was developed for academic and educational purposes.

A formal open-source license can be added to the repository if the project is intended for public distribution.

---

<p align="center">
  <strong>Lora Movies 🎬</strong>
  <br>
  Discover. Watch. Match.
</p>
