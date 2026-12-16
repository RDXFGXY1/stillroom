// Loop locally generated stereo textures. No network or microphone access.
export const soundscapes=[
  ['rain','Rain','pixel-rain'],['surf','Ocean waves','lofi'],
  ['wind','Forest wind','ivy'],['fire','Fireplace','lanterns'],
  ['brown','Brown noise','moonlight']
];
let context;
const layers=new Map();
function texture(id){
  const rate=context.sampleRate;
  const buffer=context.createBuffer(2,rate*8,rate);
  for(let channel=0;channel<2;channel++){
    const samples=buffer.getChannelData(channel);
    let low=0,bass=0,crackle=0;
    for(let i=0;i<samples.length;i++){
      const white=Math.random()*2-1,phase=i/samples.length*2*Math.PI;
      low+=.14*(white-low);
      bass+=.012*(low-bass);
      let value=0;
      switch(id){
        case 'rain':
          if(Math.random()<85/rate)crackle=.32;
          value=.085*white+low*(.32+crackle);crackle*=.993;break;
        case 'surf':
          value=(low*.38+bass*1.55+white*.055)*(.6+.36*Math.sin(phase+.45*Math.cos(phase*2)));break;
        case 'wind':
          value=(low*.26+bass*2)*(.65+.23*Math.sin(phase)+.12*Math.cos(phase*3));break;
        case 'fire':
          if(Math.random()<11/rate)crackle=.1+.48*Math.random();
          value=bass*1.5+low*.1+white*crackle;crackle*=.985;break;
        case 'brown':value=bass*2.7;break;
      }
      samples[i]=value*Math.min(1,i/300,(samples.length-1-i)/300);
    }
  }
  return buffer;
}
export function mixSound(id,level){
  if(!level&&!layers.has(id))return;
  context??=new AudioContext();
  if(context.state==='suspended')context.resume();
  let layer=layers.get(id);
  if(!layer){
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=texture(id);source.loop=true;gain.gain.value=0;
    source.connect(gain).connect(context.destination);source.start();
    layer={source,gain};layers.set(id,layer);
  }
  layer.gain.gain.setTargetAtTime(level/100,context.currentTime,.035);
  if(!level){
    layer.source.stop(context.currentTime+.2);
    layers.delete(id);
    if(!layers.size){
      const idle=context;context=null;
      setTimeout(()=>idle.close(),300);
    }
  }
}
