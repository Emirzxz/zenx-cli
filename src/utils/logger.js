const colors = { reset: '\x1b[0m', bold: '\x1b[1m', cyan: '\x1b[36m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', gray: '\x1b[90m', magenta: '\x1b[35m' };
const enabled = () => Boolean(process.stdout.isTTY && !process.env.NO_COLOR);
export function color(value, tone) { return enabled() ? `${colors[tone] || ''}${value}${colors.reset}` : String(value); }
export const logger = {
  info: (s) => console.log(color(s, 'cyan')),
  success: (s) => console.log(color(s, 'green')),
  warn: (s) => console.log(color(s, 'yellow')),
  error: (s) => console.error(color(s, 'red')),
  muted: (s) => console.log(color(s, 'gray')),
};
