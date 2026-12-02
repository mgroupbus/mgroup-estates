/* Sabai Retreat shared client: Supabase project and the sabai-api helper. */
(function(){
  var SB_URL='https://iwipvfkjfsveycppqhxc.supabase.co';
  var SB_KEY=atob('ZXlKaGJHY2lPaUpJVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SnBjM01pT2lKemRYQmhZbUZ6WlNJc0luSmxaaUk2SW1sM2FYQjJabXRxWm5OMlpYbGpjSEJ4YUhoaklpd2ljbTlzWlNJNkltRnViMjRpTENKcFlYUWlPakUzTnpRM056STVOellzSW1WNGNDSTZNakE1TURNME9EazNObjAuVF9Yd3BCcE5kZXFRTGpYdXVsRVB3bFV2Q045dVhITlRqM0I3dE14YnRGbw==');
  window.SABAI={
    url:SB_URL, key:SB_KEY,
    api:function(action,body,accessToken){
      return fetch(SB_URL+'/functions/v1/sabai-api',{method:'POST',
        headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+(accessToken||SB_KEY)},
        body:JSON.stringify(Object.assign({action:action},body||{}))})
      .then(function(r){return r.json().then(function(d){if(!r.ok){var e=new Error(d.message||d.error||'error');e.code=d.error;e.data=d;throw e;}return d;});});
    },
    thb:function(n){return n==null?'—':'฿'+Number(n).toLocaleString('en-US');},
    esc:function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});},
    STATUS:{requested:'Awaiting quote',awaiting_payment:'Awaiting payment',paid:'Confirmed · Paid',cancelled:'Cancelled'}
  };
})();
