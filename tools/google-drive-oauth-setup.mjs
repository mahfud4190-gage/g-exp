// Local administrator-only utility. Never commit OAuth credentials or the printed refresh token.
// 1. GE_GOOGLE_CLIENT_ID and GE_GOOGLE_CLIENT_SECRET from Google Cloud OAuth Desktop App.
// 2. Run `node tools/google-drive-oauth-setup.mjs url`; open printed consent URL.
// 3. Run `node tools/google-drive-oauth-setup.mjs exchange 'CODE_FROM_REDIRECT'`.
const clientId=process.env.GE_GOOGLE_CLIENT_ID,clientSecret=process.env.GE_GOOGLE_CLIENT_SECRET;
if(!clientId||!clientSecret){console.error('Set GE_GOOGLE_CLIENT_ID and GE_GOOGLE_CLIENT_SECRET in your local shell.');process.exit(1)}
// Desktop OAuth supports the localhost loopback redirect. The same redirect URI must be used for both steps.
const redirectUri='http://127.0.0.1:53682/oauth/callback';
const mode=process.argv[2];
if(mode==='url'){
 const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 for(const [key,value] of Object.entries({client_id:clientId,redirect_uri:redirectUri,response_type:'code',scope:'https://www.googleapis.com/auth/drive.file',access_type:'offline',prompt:'consent'}))u.searchParams.set(key,value);
 console.log('Open this URL while signed in to the dedicated G-Exp storage account:\n'+u.toString());
 console.log('\nCopy the `code` query parameter from the localhost redirect URL. The browser may show a connection error; no local server is needed.');
}else if(mode==='exchange'){
 const code=process.argv[3];if(!code)throw new Error('Provide the authorization code.');
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:redirectUri,grant_type:'authorization_code'})});
 const result=await r.json();if(!r.ok||!result.refresh_token)throw new Error('OAuth exchange failed: '+JSON.stringify({error:result.error,error_description:result.error_description}));
 console.log('Save the refresh token as GE_GOOGLE_REFRESH_TOKEN in Netlify environment variables. Never commit or paste it into a chat.\n'+result.refresh_token);
}else{
 console.log('Usage: node tools/google-drive-oauth-setup.mjs url | exchange CODE');
}
