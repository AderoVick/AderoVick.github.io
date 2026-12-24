// Loaded only after explicit opt-in. Messages stay in this dedicated worker.
// No prompts, document text or generated content are used in request URLs.
import { pipeline, env } from './vendor/assistant/transformers.min.js';
env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/assistant/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
let generator;
self.onmessage = async ({data}) => {
  try {
    if(data.type==='load'){
      let last=-1;
      generator=await pipeline('text-generation','onnx-community/SmolLM2-360M-Instruct-ONNX',{
        device:'wasm',dtype:'q4',revision:'fe7c7db4c8921c9e3fa1c65cfd296fb3b1b1a8f9',
        progress_callback:event=>{
          if(event.status==='progress'&&event.file?.endsWith('.onnx')){
            const progress=Math.floor(event.progress);
            if(Number.isFinite(progress)&&progress!==last){last=progress;self.postMessage({type:'progress',progress})}
          }
        }
      });
      self.postMessage({type:'ready'});
    }else if(data.type==='prompt'&&generator){
      const result=await generator([{role:'system',content:data.system},{role:'user',content:data.prompt}],{max_new_tokens:110,do_sample:false,repetition_penalty:1.08,return_full_text:false});
      const out=result[0].generated_text;
      const text=Array.isArray(out)?out.at(-1)?.content:out;
      if(typeof text!=='string'||!text.trim())throw Error('No answer');
      self.postMessage({type:'answer',text});
    }
  }catch{self.postMessage({type:'error'})}
};
