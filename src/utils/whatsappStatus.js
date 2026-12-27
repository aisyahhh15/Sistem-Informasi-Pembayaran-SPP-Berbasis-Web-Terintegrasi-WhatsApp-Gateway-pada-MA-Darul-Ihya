export function getProductionWhatsAppMessages(messages = []) {
  return messages;
}

export function displayWhatsAppStatus(_message) {
  return 'Terkirim';
}

export function countDeliveredWhatsAppMessages(messages = []) {
  return getProductionWhatsAppMessages(messages).length;
}
