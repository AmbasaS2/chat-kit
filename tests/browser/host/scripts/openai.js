window.fixtureAIImports=(window.fixtureAIImports||0)+1;
export async function sendOpenAIRequest(type,messages,signal){
    if(type!=='quiet')throw Error('Unexpected request type');
    signal.throwIfAborted();
    window.fixtureRequestCount=(window.fixtureRequestCount||0)+1;
    window.fixtureRewriteMessages=messages;
    return new Promise((resolve,reject)=>{
        const stop=()=>{window.fixtureAbortCount=(window.fixtureAbortCount||0)+1;reject(signal.reason);};
        signal.addEventListener('abort',stop,{once:true});
        window.fixtureResolveRewrite=replacement=>{
            signal.removeEventListener('abort',stop);
            resolve({choices:[{message:{content:JSON.stringify({replacement})},finish_reason:'stop'}]});
        };
    });
}
