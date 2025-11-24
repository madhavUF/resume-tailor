// Simple script to test your Anthropic API key
const Anthropic = require('@anthropic-ai/sdk');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question('Enter your Anthropic API key: ', async (apiKey) => {
    console.log('\nTesting API key...');
    console.log('Key starts with:', apiKey.substring(0, 15) + '...');
    console.log('Key length:', apiKey.length);
    console.log('Key has whitespace at start?', apiKey !== apiKey.trimStart());
    console.log('Key has whitespace at end?', apiKey !== apiKey.trimEnd());

    const trimmedKey = apiKey.trim();
    console.log('\nTrimmed key length:', trimmedKey.length);

    try {
        const anthropic = new Anthropic({
            apiKey: trimmedKey
        });

        console.log('\nSending test request to Claude API...');
        const message = await anthropic.messages.create({
            model: 'claude-sonnet-4-5-20250929',
            max_tokens: 50,
            messages: [{
                role: 'user',
                content: 'Say hello in 3 words or less'
            }]
        });

        console.log('\n✅ SUCCESS! Your API key works correctly.');
        console.log('Response:', message.content[0].text);

    } catch (error) {
        console.error('\n❌ ERROR:', error.message);
        console.error('Status code:', error.status);

        if (error.status === 401) {
            console.error('\nYour API key appears to be invalid. Please check:');
            console.error('1. Did you copy the complete key from console.anthropic.com?');
            console.error('2. Is there any extra whitespace or characters?');
            console.error('3. Has the key been revoked or expired?');
        }
    }

    rl.close();
});
