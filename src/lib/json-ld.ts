/** JSON for an inline <script type="application/ld+json">: "<" is escaped so no text can close the script. */
export const jsonLd = (value: unknown): string => JSON.stringify(value).replace(/</g, "\\u003c");
