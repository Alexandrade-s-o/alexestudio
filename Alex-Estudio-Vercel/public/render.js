function createWorldRenderer(canvas, optimizedForTouch) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: !optimizedForTouch, powerPreference: "default" });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "World shader compilation failed");
    }
    return shader;
  }

  const vertex = compile(gl.VERTEX_SHADER, `
    attribute vec3 aPoint;
    attribute vec3 aColor;
    attribute float aPaint;
    uniform vec3 uEye;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform vec3 uForward;
    uniform vec2 uLens;
    varying vec3 vColor;
    varying float vDepth;
    varying vec3 vPoint;
    varying float vPaint;
    void main() {
      vec3 delta = aPoint - uEye;
      float z = dot(delta, uForward);
      gl_Position = vec4(dot(delta, uRight) * uLens.x, dot(delta, uUp) * uLens.y,
                         z * 1.00133422 - 0.16010674, z);
      vColor = aColor;
      vDepth = z;
      vPoint = aPoint;
      vPaint = aPaint;
    }`);
  const fragment = compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform vec3 uSky;
    uniform sampler2D uOil;
    varying vec3 vColor;
    varying float vDepth;
    varying vec3 vPoint;
    varying float vPaint;
    void main() {
      float fog = smoothstep(10.0, 66.0, vDepth) * 0.65;
      float ground = 1.0 - smoothstep(0.05, 1.0, vPoint.y);
      float threshold = mod(vPoint.z - 8.0, 30.0);
      float edge = 1.0 - smoothstep(0.15, 2.5, min(threshold, 30.0 - threshold));
      float daylight = 0.97 + 0.055 * sin(vPoint.x * 0.36 + vPoint.z * 0.08);
      vec3 pigment = vColor * (daylight - edge * ground * 0.12);
      if (vPaint > 0.5) {
        vec2 plane = vPaint < 1.5 ? vec2(vPoint.x, vPoint.y) :
                     vPaint < 2.5 ? vec2(vPoint.z - 38.0, vPoint.y) : vPoint.xz;
        vec2 cell = plane / vec2(6.6, 5.6) + vec2(0.27, 0.40);
        vec2 uv = 1.0 - abs(mod(cell, 2.0) - 1.0);
        vec3 oil = texture2D(uOil, vec2(uv.x, 1.0 - uv.y)).rgb;
        float brush = dot(oil, vec3(0.24, 0.69, 0.07));
        vec3 painted = oil * vec3(0.72, 1.24, 1.01) * (0.83 + brush * 1.08);
        pigment = mix(pigment, painted, 0.81);
      }
      vec2 pixel = mod(floor(gl_FragCoord.xy), 127.0);
      float grain = fract(dot(pixel, vec2(0.754878, 0.569840)));
      gl_FragColor = vec4(clamp(mix(pigment, uSky, fog) + (grain - 0.5) * 0.015, 0.0, 1.0), 1.0);
    }`);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || "World shader link failed");
  }
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  const point = gl.getAttribLocation(program, "aPoint");
  const color = gl.getAttribLocation(program, "aColor");
  const paint = gl.getAttribLocation(program, "aPaint");
  const uniforms = Object.fromEntries(["Eye", "Right", "Up", "Forward", "Lens", "Sky", "Oil"].map(key => [key, gl.getUniformLocation(program, "u" + key)]));
  const world = new Float32Array(buildWorld());
  const landscape = gl.createBuffer();
  // Door geometry is immutable between angles; keep the GPU buffer for each leaf.
  const doors = GATES.map(gate => ({gate, buffer: gl.createBuffer(), angle: NaN, count: 0}));
  gl.bindBuffer(gl.ARRAY_BUFFER, landscape);
  gl.bufferData(gl.ARRAY_BUFFER, world, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.enableVertexAttribArray(point);
  gl.enableVertexAttribArray(color);
  const oil = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, oil);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([24, 55, 41, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const wallImage = new Image();
  wallImage.onload = () => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, oil);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wallImage);
    gl.activeTexture(gl.TEXTURE0);
    queuePaint();
  };
  wallImage.src = "media/cielo-oleo.webp";
  gl.activeTexture(gl.TEXTURE0);
  const decor = buildDecorRenderer(gl, compile);

  function draw(buffer, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(paint);
    gl.vertexAttribPointer(paint, 1, gl.FLOAT, false, 28, 24);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function render(camera, width, height) {
    const mobile = optimizedForTouch || width <= 720;
    const pixelBudget = mobile ? 480 * 840 : 1600 * 1000;
    const density = Math.min(window.devicePixelRatio || 1, mobile ? 1.02 : 1.65,
                            Math.sqrt(pixelBudget / (width * height)));
    const pixelsWide = Math.max(1, Math.round(width * density));
    const pixelsHigh = Math.max(1, Math.round(height * density));
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    const z = camera.eye[2];
    for (const door of doors) {
      const raw = gateAngle(z,door.gate.z);
      const angle = Math.round(raw * 85) / 85;
      if (angle === door.angle) continue;
      const vertices = new Float32Array(doorGeometry(door.gate,angle));
      gl.bindBuffer(gl.ARRAY_BUFFER,door.buffer);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
      door.count = vertices.length / 7;
      door.angle = angle;
    }
    const sky = skyAt(z);
    gl.viewport(0, 0, pixelsWide, pixelsHigh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniform3fv(uniforms.Eye, camera.eye);
    gl.uniform3fv(uniforms.Right, camera.right);
    gl.uniform3fv(uniforms.Up, camera.up);
    gl.uniform3fv(uniforms.Forward, camera.forward);
    gl.uniform2f(uniforms.Lens, camera.lens / camera.aspect, camera.lens);
    gl.uniform3fv(uniforms.Sky, sky);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, oil);
    gl.uniform1i(uniforms.Oil, 1);
    gl.activeTexture(gl.TEXTURE0);
    draw(landscape, world.length / 7);
    for (const door of doors) draw(door.buffer, door.count);
    gl.disableVertexAttribArray(paint);
    decor(camera, sky);
  }

  return { render };
}
