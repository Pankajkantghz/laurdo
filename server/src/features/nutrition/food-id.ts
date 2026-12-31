import { z } from "zod";

// Existing local IDs remain valid. Provider IDs identify their source on every lookup.
export const foodIdSchema = z.string().regex(/^(?:\d{1,30}|off:\d{8,14}|fs:\d{1,20}|nx:[a-f0-9]{24}|fdc:\d{1,12})$/i);
