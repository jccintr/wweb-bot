const { Client,LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');

// Configuração do intervalo de reset (em minutos)
const RESET_INTERVAL_MINUTES = 30;
const RESET_INTERVAL_MS = RESET_INTERVAL_MINUTES * 60 * 1000;

// Objeto para rastrear contatos e timestamps
let respondedContacts = {};

// Caminho para arquivo de persistência
const STORAGE_FILE = './responded_contacts.json';

// Carregar contatos já respondidos do arquivo (se existir)
if (fs.existsSync(STORAGE_FILE)) {
    const data = fs.readFileSync(STORAGE_FILE, 'utf-8');
    respondedContacts = JSON.parse(data);
    console.log(`[${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}] Contatos carregados do arquivo ${STORAGE_FILE}`);
}

// Função para determinar a saudação com base na hora
function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 18) return 'Boa tarde';
    return 'Boa noite';
}

function getTimestamp() {
    return new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

const client = new Client({
   authStrategy: new LocalAuth({
        dataPath: 'sessionData'}),
    puppeteer: {
        headless: true, // Headless para servidores
        args: ['--no-sandbox', '--disable-setuid-sandbox'] // Necessário para servidores
    }
});

client.on('ready', () => {
    console.log(`[${getTimestamp()}] Your bot is running !`);
});

client.on('qr', qr => {
    qrcode.generate(qr, {small: true});
    console.log(`[${getTimestamp()}] Escaneie o QR code acima com o WhatsApp.`);
});


client.on('message', async message => {
    const contactId = message.from; // Número do contato (ex.: 5511999999999@c.us)
    // Ignora mensagens de grupos (terminam com @g.us)
    if (contactId.includes('@g.us')) {
        console.log(`[${getTimestamp()}] Mensagem ignorada de ${contactId} (grupo)`);
        return;
    }

    const greeting = getGreeting();
    const initial_message = `${greeting}, sou o assistente virtual do Julio Cesar. No momento meu ele não pode responder. Deixe sua mensagem que em breve ela será respondida.`;
    const currentTime = Date.now();

    // Verifica se o contato já recebeu a mensagem e se o intervalo de reset passou
    const lastMessageTime = respondedContacts[contactId];
    const canSendMessage = !lastMessageTime || (currentTime - lastMessageTime) > RESET_INTERVAL_MS;

    if (canSendMessage) {
        await client.sendMessage(contactId, initial_message);
        respondedContacts[contactId] = currentTime; // Atualiza o timestamp
        // limpa os registros antigos
        const cutoffTime = Date.now() - 2 * 24 * 60 * 60 * 1000; // 2 dias
        respondedContacts = Object.fromEntries(
            Object.entries(respondedContacts).filter(([_, timestamp]) => timestamp > cutoffTime)
        );
        // Salva o estado no arquivo
        fs.writeFileSync(STORAGE_FILE, JSON.stringify(respondedContacts), 'utf-8');
        console.log(`[${getTimestamp()}] Mensagem automática enviada para ${contactId}: ${initial_message}`);
    } else {
        console.log(`[${getTimestamp()}] Mensagem automática não enviada para ${contactId} (intervalo de ${RESET_INTERVAL_MINUTES} minutos ainda não passou)`);
    }

    // Responde a comandos específicos
    if (message.body.toLowerCase() === 'ping') {
        await message.reply('pong');
        console.log(`[${getTimestamp()}] Respondeu 'pong' para ${contactId}`);
    }
});

client.on('disconnected', (reason) => {
    console.log(`[${getTimestamp()}] Desconectado: ${reason}`);
    client.initialize();
});

client.initialize();
