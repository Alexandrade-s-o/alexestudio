const DECOR = [
  ...[
    [-3.97,7.49,2.42,.06], [3.97,7.49,2.42,-.06], [-3.05,11.3,1.44, .18], [3.49,13.4,1.06,-.26], [-4.24,14.67,2.06,.28],
    [4.89,16.72,1.77,-.42],[-3.47,18.83,1.25,.17],[4.34,19.9,2.38,-.33],
    [-5.10,23.3,2.28,.33],[3.55,24.72,1.17,-.25],[-3.91,27.61,1.86,.43],
    [4.86,29.3,2.42,-.46],[-3.46,31.4,1.22,.22],[3.67,34.5,1.77,-.22]
  ].map(([x,z,h,a])=>["flor",x,h*.49,z,h*.80,h,a]),
  ["anciano",-4.65,2.69,44.72,2.1,2.6,-.25],
  ["anita",4.65,2.66,44.72,2.09,2.65,.25],
  ["sombrero",5.10,2.59,49.87,2.0,2.54,.25],
  ["anciano",-5.55,2.69,55.02,2.1,2.6,-.25],
  ["anita",3.3,3.15,59.9,1.92,2.43,.15],
  ["sombrero",-2.89,3.07,61.10,1.88,2.38,-.12],
  ["plano",-4.17,2.30,74.2,3.46,2.34,-.3],
  ["plano",4.55,3.0,80.25,3.8,2.57,.34],
  ["plano",-5.12,2.86,85.8,3.55,2.40,-.18]
];
const DECOR_FILES = {
  flor:"media/flor-maleza.png", anciano:"media/oleo-anciano.webp",
  anita:"media/oleo-anita.webp", sombrero:"media/oleo-sombrero.webp",
  plano:"media/plano-casa-azul.svg"
};
function buildDecorRenderer(gl, compile) {
 const vs=compile(gl.VERTEX_SHADER,`
  attribute vec3 aP; attribute vec2 aUV;
  uniform vec3 uEye,uRight,uUp,uForward; uniform vec2 uLens;
  varying vec2 vUV; varying float vZ;
  void main(){vec3 d=aP-uEye; float z=dot(d,uForward);
    gl_Position=vec4(dot(d,uRight)*uLens.x,dot(d,uUp)*uLens.y,z*1.00133422-0.16010674,z); vZ=z;vUV=aUV;}`);
 const fs=compile(gl.FRAGMENT_SHADER,`
  precision mediump float; uniform sampler2D uImage; uniform vec3 uSky;
  varying vec2 vUV;varying float vZ;
  void main(){ vec4 tex=texture2D(uImage,vUV); if(tex.a<.28) discard;
    gl_FragColor=vec4(mix(tex.rgb,uSky,smoothstep(10.,65.,vZ)*.54),tex.a); }`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
 gl.deleteShader(vs);gl.deleteShader(fs);
 const u=Object.fromEntries(["Eye","Right","Up","Forward","Lens","Sky","Image"].map(k=>[k,gl.getUniformLocation(program,"u"+k)]));
 const point=gl.getAttribLocation(program,"aP"),uv=gl.getAttribLocation(program,"aUV");
 const group=Object.entries(DECOR_FILES).map(([key,source])=>{
   const positions=[];
   for(const [k,x,y,z,w,h,a] of DECOR) if(k===key){
     const pos=(i,j)=>[x+Math.cos(a)*i*w,y+j*h,z+Math.sin(a)*i*w,i+.5,.5-j];
     const A=pos(-.5,-.5),B=pos(.5,-.5),C=pos(.5,.5),D=pos(-.5,.5);
     positions.push(...A,...B,...C,...A,...C,...D);
   }
   const vb=gl.createBuffer(),texture=gl.createTexture();
   gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(positions),gl.STATIC_DRAW);
   const out={vb,texture,count:positions.length/5,ready:false};
   const img=new Image();
   img.onload=()=>{
     gl.bindTexture(gl.TEXTURE_2D,texture);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     out.ready=true;queuePaint();
   };
   img.onerror=()=>console.warn("Decorado no disponible:",key);
   img.src=source;
   return out;
 });
 return (camera, sky)=>{
   gl.useProgram(program);
   for(const k of ["Eye","Right","Up","Forward"])gl.uniform3fv(u[k],camera[k.toLowerCase()]);
   gl.uniform3fv(u.Sky,sky);gl.uniform2f(u.Lens,camera.lens/camera.aspect,camera.lens);
   gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.Image,0);
   gl.enableVertexAttribArray(point);gl.enableVertexAttribArray(uv);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   for(const {vb,texture,count,ready} of group) if(ready&&count){
     gl.bindTexture(gl.TEXTURE_2D,texture);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
     gl.vertexAttribPointer(point,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,20,12);
     gl.drawArrays(gl.TRIANGLES,0,count);
   }
   gl.disable(gl.BLEND);
 };
}
