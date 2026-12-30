// Pluggable WhatsApp Business API Adapter (Meta Cloud API / BSP)
// Defaults cleanly to transparent Simulator when live credentials are not configured.

async function sendWhatsAppMessage({ recipientName, recipientMobile, messageBody, buttons = null, templateCode = null }) {
  const provider = (process.env.WHATSAPP_PROVIDER || 'SIMULATOR').toUpperCase();

  if (provider === 'META_CLOUD' && process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    const url = `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const payload = {
      messaging_product: 'whatsapp',
      to: recipientMobile.startsWith('91') ? recipientMobile : `91${recipientMobile}`,
      type: buttons ? 'interactive' : 'text',
      ...(buttons
        ? {
            interactive: {
              type: 'button',
              body: { text: messageBody },
              action: {
                buttons: buttons.slice(0, 3).map((b) => ({
                  type: 'reply',
                  reply: { id: b.id, title: b.label.slice(0, 20) },
                })),
              },
            },
          }
        : { text: { body: messageBody } }),
    };

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return {
        provider: 'META_CLOUD',
        status: 'FAILED',
        messageId: null,
        failureReason: data?.error?.message || 'WhatsApp API error',
      };
    }
    return {
      provider: 'META_CLOUD',
      status: 'SENT',
      messageId: data?.messages?.[0]?.id || `WA-${Date.now()}`,
      failureReason: null,
    };
  }

  // Realistic Simulator (marks majority as READ/DELIVERED, small % FAILED)
  const hash = recipientMobile.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const bucket = hash % 12;
  const status = bucket === 11 ? 'FAILED' : bucket % 3 === 0 ? 'DELIVERED' : 'READ';

  return {
    provider: 'SIMULATOR',
    status,
    messageId: `SIM-WA-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`,
    failureReason: status === 'FAILED' ? 'Number not registered on WhatsApp (simulated)' : null,
    templateCode,
    recipientName,
  };
}

module.exports = { sendWhatsAppMessage };
