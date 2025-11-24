// Quick API key validator
// INSTRUCTIONS: Replace 'YOUR_API_KEY_HERE' below with your actual API key, then run: node validate-key.js

const Anthropic = require('@anthropic-ai/sdk');

// ⬇️ PASTE YOUR API KEY BELOW (between the quotes) ⬇️
const API_KEY = 'sk-ant-api03-l-s...qgAA';
// ⬆️ PASTE YOUR API KEY ABOVE (between the quotes) ⬆️

async function validateKey() {
    console.log('\n=== API Key Validation ===\n');

    if (API_KEY === 'sk-ant-api03-l-s...qgAA') {
        console.error('❌ ERROR: You need to edit this file and paste your API key first!');
        console.error('   Open validate-key.js and replace YOUR_API_KEY_HERE with your actual key.\n');
        process.exit(1);
    }

    console.log('Key preview:', API_KEY.substring(0, 20) + '...' + API_KEY.substring(API_KEY.length - 4));
    console.log('Key length:', API_KEY.length, 'characters');
    console.log('Has leading spaces?', API_KEY !== API_KEY.trimStart());
    console.log('Has trailing spaces?', API_KEY !== API_KEY.trimEnd());

    const trimmedKey = API_KEY.trim();
    console.log('\nAfter trimming:');
    console.log('  Length:', trimmedKey.length, 'characters');

    if (trimmedKey.length < 100) {
        console.error('  ⚠️  WARNING: Key seems too short (should be ~108 characters)');
        console.error('  ⚠️  You may have only copied part of the key!\n');
    } else {
        console.log('  ✓ Length looks good\n');
    }

    try {
        console.log('Testing key with Anthropic API...');
        const anthropic = new Anthropic({ apiKey: trimmedKey });

        const message = await anthropic.messages.create({
            model: 'claude-sonnet-4-5-20250929',
            max_tokens: 50,
            messages: [{
                role: 'user',
                content: 'Reply with just the word "success"'
            }]
        });

        console.log('\n✅ SUCCESS! Your API key is valid and working!');
        console.log('Claude responded:', message.content[0].text);
        console.log('\nYou can now use this key in the Resume Tailor app.\n');

    } catch (error) {
        console.error('\n❌ VALIDATION FAILED');
        console.error('Error type:', error.constructor.name);
        console.error('Status code:', error.status);
        console.error('Message:', error.message);

        if (error.status === 401) {
            console.error('\n💡 This means the API key is invalid. Common causes:');
            console.error('   1. Only part of the key was copied (check the length above)');
            console.error('   2. The key was revoked in the Anthropic console');
            console.error('   3. The key has extra characters or formatting');
            console.error('   4. You copied a different credential (not the API key)');
            console.error('\n   Try creating a NEW API key at: https://console.anthropic.com/settings/keys\n');
        }

        process.exit(1);
    }
}

validateKey();
