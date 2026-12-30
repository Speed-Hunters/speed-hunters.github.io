import * as T from 'three'

// Keep highlights linear until after lens glare has been composited.
export function makeLens(renderer:T.WebGLRenderer,samples:number){
 const hdr=new T.WebGLRenderTarget(2,2,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,samples})
 const bloom=()=>new T.WebGLRenderTarget(1,1,{type:hdr.texture.type,depthBuffer:false})
 const small=bloom(),temp=bloom()
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial())
 quad.frustumCulled=false
 function pass(uniforms:Record<string,T.IUniform>,fragmentShader:string){
  return new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'varying vec2 p;uniform sampler2D src;uniform vec2 texel;\n'+fragmentShader})
 }
 const pixel=new T.Vector2(),blurPixel=new T.Vector2()
 const bright=pass({src:{value:hdr.texture},texel:{value:pixel}},`
 void main(){
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
   vec2 signUV=vec2(float(i-2*(i/2)),float(i/2))-.5;
   vec3 rgb=texture2D(src,p+signUV*texel*2.).rgb;
   float k=max(max(rgb.r,rgb.g),rgb.b);
   sum+=min(rgb,vec3(7.))*smoothstep(.87,2.2,k);
  }
  gl_FragColor=vec4(sum*.25,1.);
 }`)
 const blur=pass({src:{value:small.texture},texel:{value:blurPixel}},`
 void main(){
  vec3 b=texture2D(src,p).rgb*.227;
  b+=(texture2D(src,p+1.385*texel).rgb+texture2D(src,p-1.385*texel).rgb)*.316;
  b+=(texture2D(src,p+3.23*texel).rgb+texture2D(src,p-3.23*texel).rgb)*.0705;
  gl_FragColor=vec4(b,1.);
 }`)
 const composite=pass({src:{value:hdr.texture},texel:{value:pixel},haze:{value:small.texture},speed:{value:0}},`
 uniform sampler2D haze;
 uniform float speed;
 void main(){
  vec2 q=p-.5;
  vec2 move=q*speed*smoothstep(.17,.61,length(q));
  vec3 col=texture2D(src,p).rgb;
  col=(col*2.+texture2D(src,p+move).rgb+texture2D(src,p-move).rgb)*.25;
  col+=texture2D(haze,p).rgb*.085;
  col*=1.-.52*dot(q,q);
  col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,.89);
  col+=vec3(.001,.0014,.002);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  gl_FragColor.rgb+=.013*(grain-.5);
 }`)
 const dimensions=new T.Vector2()
 function draw(material:T.ShaderMaterial,target:T.WebGLRenderTarget|null){
  quad.material=material;renderer.setRenderTarget(target);renderer.render(quad,camera)
 }
 return (scene:T.Scene,view:T.Camera,speed:number,scale:number)=>{
  renderer.getDrawingBufferSize(dimensions)
  const w=Math.max(1,Math.round(dimensions.x*scale)),h=Math.max(1,Math.round(dimensions.y*scale))
  if(hdr.width!==w||hdr.height!==h){
   hdr.setSize(w,h);small.setSize(Math.ceil(w/4),Math.ceil(h/4));temp.setSize(small.width,small.height)
   pixel.set(1/w,1/h)
  }
  renderer.setRenderTarget(hdr);renderer.render(scene,view)
  draw(bright,small)
  blurPixel.set(1.6/small.width,0);blur.uniforms.src.value=small.texture;draw(blur,temp)
  blurPixel.set(0,1.15/small.height);blur.uniforms.src.value=temp.texture;blur.uniformsNeedUpdate=true;draw(blur,small)
  composite.uniforms.speed.value= .003*T.MathUtils.smoothstep(speed,26,94)
  draw(composite,null)
 }
}
