import { neon } from '@netlify/neon';

// This function initializes the database tables
// Call it once via: https://your-site.netlify.app/.netlify/functions/init-db
export default async (req, context) => {
    try {
        const sql = neon();

        // Create users table with email verification and 2FA fields
        await sql`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                name VARCHAR(255) NOT NULL,
                email_verified BOOLEAN DEFAULT FALSE,
                two_factor_enabled BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `;

        // Add new columns if they don't exist (for existing databases)
        await sql`
            DO $$ 
            BEGIN 
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='email_verified') THEN
                    ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT FALSE;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='two_factor_enabled') THEN
                    ALTER TABLE users ADD COLUMN two_factor_enabled BOOLEAN DEFAULT FALSE;
                END IF;
            END $$;
        `;

        // Create sessions table
        await sql`
            CREATE TABLE IF NOT EXISTS sessions (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                token VARCHAR(255) UNIQUE NOT NULL,
                expires_at TIMESTAMP NOT NULL,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `;

        // Create verification codes table (for email verification and 2FA)
        await sql`
            CREATE TABLE IF NOT EXISTS verification_codes (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL,
                code VARCHAR(6) NOT NULL,
                type VARCHAR(50) NOT NULL,
                expires_at TIMESTAMP NOT NULL,
                used BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `;

        // Create index on email for faster lookups
        await sql`
            CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)
        `;

        // Create index on session token for faster lookups
        await sql`
            CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token)
        `;

        // Create index on verification codes
        await sql`
            CREATE INDEX IF NOT EXISTS idx_verification_codes_email ON verification_codes(email)
        `;

        return new Response(JSON.stringify({
            success: true,
            message: 'Database tables created/updated successfully'
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Database initialization error:', error);
        return new Response(JSON.stringify({
            error: 'Failed to initialize database',
            details: error.message
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};
