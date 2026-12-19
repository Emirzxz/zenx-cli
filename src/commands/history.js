export function showHistory(session) {
  if (!session.messages.length) { console.log('Conversation is empty.'); return; }
  session.messages.slice(-20).forEach((item, i) => console.log(`${i + 1}. [${item.role}] ${item.content.replace(/\s+/g, ' ').slice(0, 180)}${item.content.length > 180 ? '…' : ''}`));
}
