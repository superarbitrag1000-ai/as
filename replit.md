# Overview
PRICEDOC is a comprehensive medical clinic management system, a full-stack web application designed for complete administrative control over clinics, doctors, services, appointments, reviews, statistics, and notifications. It features a modern, pixel-perfect admin dashboard and aims to provide robust data management and an optimized user experience. The system is designed for scalability, supporting hundreds of clinics with efficient data handling and performance, with a vision to streamline clinic operations and enhance patient engagement.

# User Preferences
Preferred communication style: Simple, everyday language.
Language preference: Russian (Русский язык)
Code comments: Russian language preferred

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite.
- **UI Components**: Shadcn/ui built on Radix UI primitives.
- **Styling**: Tailwind CSS with custom CSS variables.
- **State Management**: TanStack Query (React Query) for server state.
- **Routing**: Wouter for client-side routing.
- **Forms**: React Hook Form with Zod validation.

## Backend Architecture
- **Runtime**: Node.js with Express.js.
- **Language**: TypeScript with ES modules.
- **Database ORM**: Drizzle ORM with PostgreSQL dialect.
- **File Uploads**: Multer middleware.

## Database Schema
PostgreSQL is used with entities including Users, Clinics, Doctors, Services, Promotions, Appointments, Reviews, Work Experience & Education. The database employs UUID primary keys, cascading relations, soft delete functionality, and critical indexing for scalability.

## File Structure
- **Client**: `client/` directory for the React frontend.
- **Server**: `server/` directory for the Express backend.
- **Shared**: `shared/` directory for common TypeScript types and schemas.
- **Database**: Drizzle configuration and migrations in the root directory.
- **File Storage**: `uploads/` directory organized by file type (`licenses/`, `doctor-photos/`, `clinic-logos/`, `clinic-photos/`).

## Key Design Patterns
- **Type Safety**: Shared TypeScript schemas between frontend and backend.
- **Component Architecture**: Modular React components.
- **API Design**: RESTful endpoints with consistent error handling.
- **Form Management**: Centralized form components with validation.
- **Tab-based Interface**: Dashboard uses tab-based navigation.
- **Scalability**: Proper normalization, UUID primary keys, cascading relations, soft delete, and optimized queries.
- **Performance**: Extensive indexing, optimized JOINs, React Query caching, and dedicated fast endpoints.
- **UI/UX**: Searchable clinic selection, file upload validations, secure authentication flows, mobile responsiveness, tab persistence, skeleton loading effects, and auto-refresh for real-time data. Custom time selectors for working hours with 15-minute intervals and automatic time filling. Green color scheme (`#00AE9E`) for key UI elements.
- **Security**: Bcrypt password hashing, verification tokens, password reset, phone/email verification, and Google reCAPTCHA v3.
- **Visibility Control**: Cascading visibility for clinics, doctors, services, appointments, reviews, and promotions.
- **Super Admin System**: Secure, dedicated portal with two-factor authentication via `/super-admin-auth` route and consolidated data access. Supports full CRUD operations for doctor profiles, including education, work experience, and professional development, with local saving before final submission.
- **Automation**: Automatic account creation for clinic administrators upon request approval, including temporary password generation and email/SMS notification.
- **License Management**: Pure manual-only license upload system with comprehensive form validation and dual upload options (file with metadata or metadata-only). Super-admin support for managing licenses across all clinics.

# External Dependencies

## Database
- **Neon Database**: Serverless PostgreSQL via `@neondatabase/serverless`.

## UI Framework
- **Radix UI**: Low-level UI primitives for accessible components.
- **Lucide React**: Icon library.
- **Tailwind CSS**: Utility-first CSS framework.

## Communication/Authentication
- **SMSC.ru**: For SMS and call verification (2FA, phone verification).
- **Telegram**: For super admin authentication codes and new clinic request notifications.

## Bot Protection
- **Google reCAPTCHA v3**.

## Runtime Environment
- **ws**: WebSocket support for serverless environments.