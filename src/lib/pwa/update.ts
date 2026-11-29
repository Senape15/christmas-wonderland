/**
 * Regole per l'aggiornamento della PWA.
 *
 * L'aggiornamento può essere applicato in automatico all'apertura dell'app,
 * ma mai mentre l'utente sta scrivendo o ha un dialogo aperto: in quei casi
 * viene mostrato il pulsante «Aggiorna app» e la scelta resta all'utente.
 */
export function canAutoUpdate(input: {
  isTyping: boolean;
  hasModal: boolean;
}): boolean {
  return !input.isTyping && !input.hasModal;
}
