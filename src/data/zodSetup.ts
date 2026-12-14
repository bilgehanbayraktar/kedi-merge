import { z } from 'zod';

// zod would otherwise probe `new Function`, which the Content Security Policy forbids. Import this
// before any schema is built.
z.config({ jitless: true });
