const PICS = import.meta.glob('../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** URL of a Fluent Emoji picture by file name (without .png). */
export const fluent = (key: string) => PICS[`../assets/games/fluent/${key}.png`]
