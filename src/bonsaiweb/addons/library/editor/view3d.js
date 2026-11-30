// This file was generated with the assistance of an AI coding tool.
//
// The family editor's own small 3D view: three.js (fetched the first time the
// editor opens), z up, orbit / pan / zoom, click to pick a part, glow on the
// picked part. It draws only when something changes and stops completely when
// the editor is hidden (suspend) or closed (dispose).

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

export class View3D {

	static async create( container ) {

		const THREE = await import( /* @vite-ignore */ THREE_URL );
		return new View3D( THREE, container );

	}

	constructor( THREE, container ) {

		this.THREE = THREE;
		this.container = container;
		this.meshes = new Map();
		this.selected = new Set();
		this.active = true;
		this.onPick = () => {};

		const renderer = this.renderer = new THREE.WebGLRenderer( { antialias: true, alpha: true, preserveDrawingBuffer: true } );
		renderer.setPixelRatio( Math.min( 2, window.devicePixelRatio || 1 ) );
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		container.append( renderer.domElement );
		renderer.domElement.classList.add( 'fe-canvas' );

		const scene = this.scene = new THREE.Scene();
		const camera = this.camera = new THREE.PerspectiveCamera( 40, 1, 0.01, 2000 );
		camera.up.set( 0, 0, 1 );
		scene.add( new THREE.HemisphereLight( 0xffffff, 0xb8c4d6, 1.6 ) );
		const sun = this.sun = new THREE.DirectionalLight( 0xffffff, 1.6 );
		sun.position.set( 6, - 8, 12 );
		sun.castShadow = true;
		sun.shadow.mapSize.set( 2048, 2048 );
		sun.shadow.bias = - 0.0004;
		sun.shadow.normalBias = 0.02;
		scene.add( sun, sun.target );
		const ground = this.ground = new THREE.Mesh( new THREE.CircleGeometry( 1, 64 ), new THREE.ShadowMaterial( { opacity: 0.18 } ) );
		ground.receiveShadow = true;
		scene.add( ground );
		const grid = this.grid = new THREE.GridHelper( 1, 10, 0x9fb3cc, 0xd5dfeb );
		grid.rotation.x = Math.PI / 2;
		grid.material.transparent = true;
		grid.material.opacity = 0.6;
		scene.add( grid );
		this.group = new THREE.Group();
		scene.add( this.group );

		// Orbit around a target, z up.
		this.orbit = { target: new THREE.Vector3( 0, 0, 0.5 ), distance: 6, yaw: - 0.7, pitch: 0.45 };
		this._bindPointer();
		this.resizeObserver = new ResizeObserver( () => this.resize() );
		this.resizeObserver.observe( container );
		this.resize();

	}

	// --- Drawing ---------------------------------------------------------------------

	request() {

		if ( ! this.active || this.frame ) return;
		this.frame = requestAnimationFrame( () => {

			this.frame = 0;
			this.render();

		} );

	}

	render() {

		const { THREE, orbit, camera } = this;
		const cp = Math.cos( orbit.pitch );
		camera.position.copy( orbit.target ).add( new THREE.Vector3( Math.cos( orbit.yaw ) * cp, Math.sin( orbit.yaw ) * cp, Math.sin( orbit.pitch ) ).multiplyScalar( orbit.distance ) );
		camera.lookAt( orbit.target );
		// Clip planes follow the distance, so millimetre and metre files both fit.
		camera.near = Math.max( orbit.distance / 2000, 1e-4 );
		camera.far = orbit.distance * 200;
		camera.updateProjectionMatrix();
		this.renderer.render( this.scene, camera );

	}

	resize() {

		const { clientWidth: w, clientHeight: h } = this.container;
		if ( ! w || ! h ) return;
		this.renderer.setSize( w, h, false );
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.request();

	}

	// meshes: [{ itemId, positions, normals, colour: [r, g, b, a?] }]
	setMeshes( meshes, { frame = false, colours = new Map() } = {} ) {

		const { THREE } = this;
		for ( const mesh of this.meshes.values() ) {

			mesh.geometry.dispose();
			mesh.material.dispose();

		}

		this.group.clear();
		this.meshes.clear();
		for ( const m of meshes ) {

			const geometry = new THREE.BufferGeometry();
			geometry.setAttribute( 'position', new THREE.BufferAttribute( m.positions, 3 ) );
			if ( m.normals ) geometry.setAttribute( 'normal', new THREE.BufferAttribute( m.normals, 3 ) );
			else geometry.computeVertexNormals();
			const look = colours.get( m.itemId ) ?? ( m.colour ? { colour: m.colour.slice( 0, 3 ), transparency: 1 - ( m.colour[ 3 ] ?? 1 ) } : null );
			const colour = look?.colour ?? [ 0.86, 0.88, 0.92 ];
			const opacity = 1 - ( look?.transparency ?? 0 );
			const material = new THREE.MeshStandardMaterial( { color: new THREE.Color( ...colour ), roughness: 0.65, metalness: 0.05, transparent: opacity < 1, opacity, side: THREE.DoubleSide } );
			const mesh = new THREE.Mesh( geometry, material );
			mesh.castShadow = opacity > 0.5;
			mesh.receiveShadow = true;
			mesh.userData.itemId = m.itemId;
			this.group.add( mesh );
			this.meshes.set( m.itemId, mesh );

		}

		this._fitGround();
		this.highlight( [ ...this.selected ] );
		if ( frame ) this.frameAll();
		this.request();

	}

	_box() {

		const box = new this.THREE.Box3().setFromObject( this.group );
		if ( box.isEmpty() ) box.set( new this.THREE.Vector3( - 1, - 1, 0 ), new this.THREE.Vector3( 1, 1, 1 ) );
		return box;

	}

	_fitGround() {

		const box = this._box();
		const size = box.getSize( new this.THREE.Vector3() );
		const radius = Math.max( 1, Math.hypot( size.x, size.y ) );
		const centre = box.getCenter( new this.THREE.Vector3() );
		const cell = 10 ** Math.floor( Math.log10( radius ) ) / 2;
		const span = Math.ceil( radius * 1.6 / cell ) * cell * 2;
		this.grid.scale.setScalar( span );
		this.grid.position.set( centre.x, centre.y, Math.min( 0, box.min.z ) - 0.001 );
		this.ground.scale.setScalar( span * 0.6 );
		this.ground.position.set( centre.x, centre.y, Math.min( 0, box.min.z ) );
		this.sun.position.set( centre.x + radius * 2, centre.y - radius * 3, box.max.z + radius * 4 );
		this.sun.target.position.copy( centre );
		const cam = this.sun.shadow.camera;
		cam.left = cam.bottom = - radius * 2;
		cam.right = cam.top = radius * 2;
		cam.far = radius * 20;
		cam.updateProjectionMatrix();

	}

	frameAll() {

		const box = this._box();
		const size = box.getSize( new this.THREE.Vector3() ).length();
		this.orbit.target.copy( box.getCenter( new this.THREE.Vector3() ) );
		// Fit the bounding sphere in the narrower of the two fields of view.
		const fov = this.camera.fov * Math.PI / 180;
		const narrow = this.camera.aspect < 1 ? 2 * Math.atan( Math.tan( fov / 2 ) * this.camera.aspect ) : fov;
		this.orbit.distance = Math.max( size * 0.1, ( size / 2 ) / Math.sin( narrow / 2 ) * 1.15 ) || 1;
		this.request();

	}

	highlight( ids ) {

		this.selected = new Set( ids );
		for ( const [ id, mesh ] of this.meshes ) {

			const on = this.selected.has( id );
			mesh.material.emissive?.set( on ? 0x2f7bff : 0x000000 );
			mesh.material.emissiveIntensity = on ? 0.55 : 0;

		}

		this.request();

	}

	snapshot() {

		this.render();
		return this.renderer.domElement.toDataURL( 'image/png' );

	}

	// --- Input -----------------------------------------------------------------------

	_bindPointer() {

		const el = this.renderer.domElement;
		let drag = null;
		el.addEventListener( 'pointerdown', ( e ) => {

			drag = { x: e.clientX, y: e.clientY, button: e.button, shift: e.shiftKey, moved: 0 };
			el.setPointerCapture( e.pointerId );

		} );
		el.addEventListener( 'pointermove', ( e ) => {

			if ( ! drag ) return;
			const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
			drag.x = e.clientX;
			drag.y = e.clientY;
			drag.moved += Math.abs( dx ) + Math.abs( dy );
			if ( drag.button === 2 || drag.button === 1 || drag.shift ) this._pan( dx, dy );
			else {

				this.orbit.yaw -= dx * 0.008;
				this.orbit.pitch = Math.max( - 0.2, Math.min( 1.5, this.orbit.pitch + dy * 0.006 ) );

			}

			this.request();

		} );
		el.addEventListener( 'pointerup', ( e ) => {

			if ( drag && drag.moved < 5 && drag.button === 0 ) this.onPick( this.pick( e.clientX, e.clientY ) );
			drag = null;

		} );
		el.addEventListener( 'contextmenu', ( e ) => e.preventDefault() );
		el.addEventListener( 'wheel', ( e ) => {

			e.preventDefault();
			this.orbit.distance = Math.max( 1e-3, this.orbit.distance * Math.exp( e.deltaY * 0.0012 ) );
			this.request();

		}, { passive: false } );

	}

	_pan( dx, dy ) {

		const { THREE, camera, orbit } = this;
		const scale = orbit.distance * 0.0015;
		const right = new THREE.Vector3().setFromMatrixColumn( camera.matrix, 0 );
		const up = new THREE.Vector3().setFromMatrixColumn( camera.matrix, 1 );
		orbit.target.addScaledVector( right, - dx * scale ).addScaledVector( up, dy * scale );

	}

	pick( x, y ) {

		const { THREE } = this;
		const rect = this.renderer.domElement.getBoundingClientRect();
		const ray = new THREE.Raycaster();
		ray.setFromCamera( new THREE.Vector2( ( ( x - rect.left ) / rect.width ) * 2 - 1, - ( ( y - rect.top ) / rect.height ) * 2 + 1 ), this.camera );
		const hit = ray.intersectObjects( [ ...this.meshes.values() ], false )[ 0 ];
		return hit ? hit.object.userData.itemId : null;

	}

	// --- Life ------------------------------------------------------------------------

	suspend() {

		this.active = false;
		if ( this.frame ) cancelAnimationFrame( this.frame );
		this.frame = 0;

	}

	resume() {

		this.active = true;
		this.resize();

	}

	dispose() {

		this.suspend();
		this.resizeObserver.disconnect();
		this.setMeshes( [] );
		this.renderer.dispose();
		this.renderer.forceContextLoss?.();
		this.renderer.domElement.remove();

	}

}
