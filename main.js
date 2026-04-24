import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// librerias para el efecto de brillo pro
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// variables globales
let scene, camera, renderer, controls, composer;
let sol, luzAmbiental, discoSol; 
let particulasPetalos, particulasPolen; 
let mariposas = []; 
let tiempoDia = 0; 
let floresSuelo; 

// reloj para q la animacion corra fluida a buenos fps
const reloj = new THREE.Clock(); 
const textureLoader = new THREE.TextureLoader();

// boton para entrar a la escena
document.getElementById('btn-iniciar').addEventListener('click', () => {
    document.getElementById('pantalla-inicio').style.display = 'none';
    document.getElementById('scene-container').style.display = 'block';
    iniciarEscena();
});

function iniciarEscena() {
    // config basica de la escena
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); 
    scene.fog = new THREE.FogExp2(0x87CEEB, 0.012); 

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 15);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio); 
    
    // sombras y mapping de color realista
    renderer.shadowMap.enabled = true; 
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
    renderer.toneMapping = THREE.ACESFilmicToneMapping; 
    renderer.toneMappingExposure = 1.0; 

    document.getElementById('scene-container').appendChild(renderer.domElement);

    // configuracion del bloom (resplandor cinematografico)
    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.6, 0.4, 0.85);
    
    composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);

    // controles de camara
    controls = new OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = Math.PI / 2; // evita ver debajo del piso
    controls.target.set(0, 4, 0); 
    controls.update();

    // iluminacion
    luzAmbiental = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(luzAmbiental);

    sol = new THREE.DirectionalLight(0xffffff, 2);
    sol.castShadow = true;
    sol.shadow.camera.left = -30; sol.shadow.camera.right = 30;
    sol.shadow.camera.top = 30; sol.shadow.camera.bottom = -30;
    sol.shadow.mapSize.width = 2048; 
    sol.shadow.mapSize.height = 2048;
    scene.add(sol);

    // el disco del sol que se ve en el cielo
    discoSol = new THREE.Mesh(
        new THREE.SphereGeometry(2, 32, 32),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    scene.add(discoSol);

    // textura del pasto
    const texturaPasto = textureLoader.load('./assets/textures/pasto.jpg');
    texturaPasto.wrapS = texturaPasto.wrapT = THREE.RepeatWrapping;
    texturaPasto.repeat.set(15, 15); 
    const materialPasto = new THREE.MeshStandardMaterial({ map: texturaPasto, roughness: 0.9 });
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), materialPasto); 
    piso.rotation.x = -Math.PI / 2;
    piso.receiveShadow = true;
    scene.add(piso);

    // particulas y detalles
    crearSistemasDeParticulas();
    crearFloresSueloCode(); 
    crearRocasSuelo();
    cargarModelos();
    iniciarAudio();
    
    // iniciar animacion
    animate();
}

function crearSistemasDeParticulas() {
    // lluvia de petalos con textura png
    const geoPetalos = new THREE.BufferGeometry();
    const posPetalos = new Float32Array(400 * 3);
    for (let i = 0; i < 400 * 3; i++) posPetalos[i] = (Math.random() - 0.5) * 50;
    geoPetalos.setAttribute('position', new THREE.BufferAttribute(posPetalos, 3));
    
    const texPetalo = textureLoader.load('./assets/textures/petalo.png');
    particulasPetalos = new THREE.Points(geoPetalos, new THREE.PointsMaterial({ 
        map: texPetalo, size: 0.5, transparent: true, opacity: 0.9, sizeAttenuation: true, alphaTest: 0.2 
    }));
    scene.add(particulasPetalos);

    // polen flotando (puntos brillantes)
    const geoPolen = new THREE.BufferGeometry();
    const posPolen = new Float32Array(600 * 3);
    for (let i = 0; i < 600 * 3; i++) posPolen[i] = (Math.random() - 0.5) * 40;
    geoPolen.setAttribute('position', new THREE.BufferAttribute(posPolen, 3));
    
    particulasPolen = new THREE.Points(geoPolen, new THREE.PointsMaterial({ 
        color: 0xffdb58, size: 0.08, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending 
    }));
    scene.add(particulasPolen);
}

function posicionSegura() {
    // evita q las flores se encimen en la casa o el driveway
    let x, z;
    let enConcreto = true;
    while(enConcreto) {
        x = (Math.random() - 0.5) * 60;
        z = (Math.random() - 0.5) * 60;
        if (x > -7 && x < 7 && z > -13 && z < 6) enConcreto = true; 
        else enConcreto = false; 
    }
    return {x, z};
}

function crearFloresSueloCode() {
    // florecitas de colores random generadas por codigo
    const cantidadFlores = 1000;
    const geometriaFlores = new THREE.BufferGeometry();
    const posiciones = new Float32Array(cantidadFlores * 3);
    const colores = new Float32Array(cantidadFlores * 3);
    for (let i = 0; i < cantidadFlores * 3; i += 3) {
        let pos = posicionSegura();
        posiciones[i] = pos.x; posiciones[i + 1] = 0.05; posiciones[i + 2] = pos.z; 
        const tipoFlor = Math.random();
        if (tipoFlor < 0.3) { colores[i] = 1.0; colores[i + 1] = 0.9; colores[i + 2] = 0.0; }
        else if (tipoFlor < 0.6) { colores[i] = 0.9; colores[i + 1] = 0.9; colores[i + 2] = 0.9; }
        else { colores[i] = 0.3; colores[i + 1] = 0.5; colores[i + 2] = 1.0; }
    }
    geometriaFlores.setAttribute('position', new THREE.BufferAttribute(posiciones, 3));
    geometriaFlores.setAttribute('color', new THREE.BufferAttribute(colores, 3)); 
    floresSuelo = new THREE.Points(geometriaFlores, new THREE.PointsMaterial({
        size: 0.15, vertexColors: true, transparent: true, opacity: 0.9
    }));
    scene.add(floresSuelo);
}

function crearRocasSuelo() {
    // rocas decorativas
    const rocaGeo = new THREE.DodecahedronGeometry(0.3, 0); 
    const rocaMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1 });
    for (let i = 0; i < 15; i++) { 
        const roca = new THREE.Mesh(rocaGeo, rocaMat);
        let pos = posicionSegura();
        roca.position.set(pos.x, 0.15, pos.z);
        roca.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI); 
        roca.scale.set(1 + Math.random() * 0.5, 1 + Math.random() * 0.5, 1 + Math.random() * 0.5); 
        roca.castShadow = true; roca.receiveShadow = true;
        scene.add(roca);
    }
}

function cargarModelos() {
    const loader = new GLTFLoader();

    // modelo de la casa
    loader.load('./assets/models/casa.glb', (gltf) => {
        const casa = gltf.scene;
        casa.position.set(0, 0.02, -5); 
        casa.scale.set(0.6, 0.6, 0.6);    
        casa.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
        scene.add(casa);
    });

    // bosque de cerezos
    loader.load('./assets/models/cerezo.glb', (gltf) => {
        const posicionesArboles = [[-12, 0, -8], [14, 0, -10], [-15, 0, 6], [16, 0, 8], [-8, 0, -15], [10, 0, -18], [-20, 0, 12], [22, 0, 15], [-18, 0, -5], [18, 0, -12], [-10, 0, 20], [12, 0, -25], [-25, 0, -20], [28, 0, 22], [8, 0, 25], [20, 0, 28]];
        posicionesArboles.forEach(pos => {
            const arbol = gltf.scene.clone(); 
            arbol.position.set(pos[0], pos[1], pos[2]); 
            arbol.scale.set(0.05, 0.05, 0.05); 
            arbol.rotation.y = Math.random() * Math.PI;
            arbol.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
            scene.add(arbol);
        });
    });

    // enjambre de mariposas
    loader.load('./assets/models/mariposa.glb', (gltf) => {
        for (let i = 0; i < 20; i++) { 
            const pivot = new THREE.Group();
            pivot.position.set((Math.random() - 0.5) * 25, Math.random() * 6 + 2, (Math.random() - 0.5) * 25); 
            scene.add(pivot);
            const m = gltf.scene.clone();
            m.position.set(Math.random() * 5 + 1, 0, 0); 
            m.scale.set(0.02, 0.02, 0.02); 
            pivot.add(m);
            mariposas.push({ pivote: pivot, velocidad: Math.random() * 0.03 + 0.01 });
        }
    });

    // flor 1 (tulipanes rojos) - escala nueva 1.0
    loader.load('./assets/models/flor1.glb', (gltf) => {
        for(let i = 0; i < 30; i++) {
            const f = gltf.scene.clone();
            let p = posicionSegura(); f.position.set(p.x, 0, p.z);
            f.scale.set(1.0, 1.0, 1.0); 
            f.rotation.y = Math.random() * Math.PI;
            f.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
            scene.add(f);
        }
    });

    // flor 2 (flores amarillas) - escala nueva 0.15
    loader.load('./assets/models/flor2.glb', (gltf) => {
        for(let i = 0; i < 30; i++) {
            const f = gltf.scene.clone();
            let p = posicionSegura(); f.position.set(p.x, 0, p.z);
            f.scale.set(0.15, 0.15, 0.15); 
            f.rotation.y = Math.random() * Math.PI;
            f.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
            scene.add(f);
        }
    });
}

function iniciarAudio() {
    const listener = new THREE.AudioListener();
    camera.add(listener);
    const audioLoader = new THREE.AudioLoader();
    audioLoader.load('./assets/sounds/viento.mp3', (buffer) => {
        const sonido = new THREE.Audio(listener);
        sonido.setBuffer(buffer); sonido.setLoop(true); sonido.setVolume(0.3); sonido.play();
    });
}

function animate() {
    requestAnimationFrame(animate);
    
    // delta ayuda a que la animacion sea constante sin importar los fps
    const delta = reloj.getDelta(); 
    const t = Date.now() * 0.001;

    // mover petalos
    if (particulasPetalos) {
        const p = particulasPetalos.geometry.attributes.position.array;
        for (let i = 1; i < p.length; i += 3) {
            p[i] -= 0.5 * delta; // caida fluida
            p[i-1] += Math.sin(t + i) * 0.03; 
            if (p[i] < 0) p[i] = 20; 
        }
        particulasPetalos.geometry.attributes.position.needsUpdate = true;
    }

    // mover polen
    if (particulasPolen) {
        const p = particulasPolen.geometry.attributes.position.array;
        for (let i = 1; i < p.length; i += 3) {
            p[i] += Math.sin(t * 0.5 + i) * 0.01; 
            p[i-1] += Math.cos(t * 0.5 + i) * 0.01; 
        }
        particulasPolen.geometry.attributes.position.needsUpdate = true;
    }

    // mariposas con velocidad ajustada al delta
    mariposas.forEach(m => { m.pivote.rotation.y += m.velocidad * (delta * 30); });

    // ciclo dia/noche rapido
    tiempoDia += 0.004; 
    sol.position.set(Math.cos(tiempoDia) * 35, Math.sin(tiempoDia) * 35, -25); 
    if(discoSol) discoSol.position.copy(sol.position);

    // cambios de luz y color segun la hora
    if (sol.position.y > 5) {
        // dia despejado
        sol.intensity = 2;
        sol.color.setHex(0xffffff);
        discoSol.material.color.setHex(0xffffff); 
        scene.background.lerp(new THREE.Color(0x87CEEB), 0.1);
        scene.fog.color.lerp(new THREE.Color(0x87CEEB), 0.1); 
    } else if (sol.position.y > -5) {
        // atardecer naranja
        sol.intensity = 1.5;
        sol.color.setHex(0xffaa00);
        discoSol.material.color.setHex(0xff5500); 
        scene.background.lerp(new THREE.Color(0xff7e47), 0.1);
        scene.fog.color.lerp(new THREE.Color(0xff7e47), 0.1);
    } else {
        // noche cerrada
        sol.intensity = 0.1;
        discoSol.material.color.setHex(0x111111);
        scene.background.lerp(new THREE.Color(0x050510), 0.1);
        scene.fog.color.lerp(new THREE.Color(0x050510), 0.1);
    }

    controls.update();
    composer.render(); // render con efectos pro
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});