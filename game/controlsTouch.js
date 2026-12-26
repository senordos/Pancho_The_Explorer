
var activeTouchRegions = {};

function setupTouchControls()
{
	var controls = document.querySelectorAll('#touchControls button');
	for (var i = 0; i < controls.length; i++) {
		(function(button) {
			var region = button.classList.contains('touch-left') ? 'left' :
				(button.classList.contains('touch-right') ? 'right' : 'up');
			button.addEventListener('contextmenu', function(event) { event.preventDefault(); });
			button.addEventListener('touchstart', function(event) {
				event.preventDefault();
				if (window.PointerEvent) { return; }
				for (var j = 0; j < event.changedTouches.length; j++) {
					activeTouchRegions[event.changedTouches[j].identifier] = region;
				}
				syncTouchButtonState();
			}, { passive: false });
			function releaseTouches(event) {
				if (window.PointerEvent) { return; }
				event.preventDefault();
				for (var j = 0; j < event.changedTouches.length; j++) {
					clearTouchButtonForId(event.changedTouches[j].identifier);
				}
				syncTouchButtonState();
			}
			button.addEventListener('touchend', releaseTouches, { passive: false });
			button.addEventListener('touchcancel', releaseTouches, { passive: false });
			button.addEventListener('pointerdown', function(event) {
				event.preventDefault();
				activeTouchRegions[event.pointerId] = region;
				try { button.setPointerCapture(event.pointerId); } catch (e) {}
				syncTouchButtonState();
			});
			function release(event) {
				clearTouchButtonForId(event.pointerId);
				syncTouchButtonState();
			}
			button.addEventListener('pointerup', release);
			button.addEventListener('pointercancel', release);
			button.addEventListener('lostpointercapture', release);
		})(controls[i]);
	}
	document.addEventListener('visibilitychange', function() {
		if (document.hidden) { resetTouchButtons(); }
	});
}

function updateTouchControls()
{
	var overlay = document.getElementById('touchControls');
	var visible = ISMOBILE && gameState == 'PLAYING';
	if (overlay.hidden == !visible) { return; }
	if (!visible) { resetTouchButtons(); }
	overlay.hidden = !visible;
}

function getTouchPoints(event)
{
	if (event && event.changedTouches && event.changedTouches.length) {
		return event.changedTouches;
	}

	if (event && typeof event.clientX === 'number' && typeof event.clientY === 'number') {
		return [{
			clientX: event.clientX,
			clientY: event.clientY,
			identifier: event.pointerId
		}];
	}

	return [];
}

function getTouchRegionForX(x)
{
	// These boundaries match the visual controls: left occupies the first
	// 160 pixels of the game, right continues to its midpoint, and jump uses
	// everything beyond that. Since x is a screen coordinate, the same regions
	// extend into the margins beside a centered canvas.
	if (x <= (160 * canvasScale + margin)) {
		return "left";
	}
	if (x < (512 * canvasScale + margin)) {
		return "right";
	}
	return "up";
}

function syncTouchButtonState()
{
	var leftPressed = false;
	var rightPressed = false;
	var upPressed = false;

	for (var pointerId in activeTouchRegions)
	{
		var region = activeTouchRegions[pointerId];
		if (region == "left") { leftPressed = true; }
		if (region == "right") { rightPressed = true; }
		if (region == "up") { upPressed = true; }
	}

	touchButtons.left.pressed = leftPressed;
	touchButtons.right.pressed = rightPressed;
	touchButtons.up.pressed = upPressed;

	player1_LeftPressed = leftPressed;
	player1_RightPressed = rightPressed;
	player1_UpPressed = upPressed;

	if (touchButtons.resetlevel.pressed == true)
	{
		player1_ResetLevelPressed = true;
		touchButtons.resetlevel.pressed = false;
	}
	else { player1_ResetLevelPressed = false; }

	if (touchButtons.continue.pressed == true)
	{
		player1_ContinuePressed = true;
		touchButtons.continue.pressed = false;
	}
	else { touchButtons.continue.pressed = false; }
}

function clearTouchButtonForId(id)
{
	if (id !== undefined && id !== null && activeTouchRegions[id] !== undefined)
	{
		delete activeTouchRegions[id];
	}

	if (touchButtons.left.touchId == id) {
		touchButtons.left.pressed = false;
		touchButtons.left.touchId = -1;
	}
	if (touchButtons.right.touchId == id) {
		touchButtons.right.pressed = false;
		touchButtons.right.touchId = -1;
	}
	if (touchButtons.up.touchId == id) {
		touchButtons.up.pressed = false;
		touchButtons.up.touchId = -1;
	}
	if (touchButtons.resetlevel.touchId == id) {
		touchButtons.resetlevel.pressed = false;
		touchButtons.resetlevel.touchId = -1;
	}
	if (touchButtons.continue.touchId == id) {
		touchButtons.continue.pressed = false;
		touchButtons.continue.touchId = -1;
	}
}

function setTouchRegionForPointer(id, x)
{
	if (id === undefined || id === null) { return; }

	var region = getTouchRegionForX(x);
	activeTouchRegions[id] = region;
	if (region == "left") { touchButtons.left.touchId = id; }
	if (region == "right") { touchButtons.right.touchId = id; }
	if (region == "up") { touchButtons.up.touchId = id; }
	
	syncTouchButtonState();
}

function isTouchControlEvent(event)
{
	var target = event && event.target;
	if (!target) { return false; }

	var tag = target.tagName && target.tagName.toUpperCase();
	if (tag == 'BUTTON' && target.classList && target.classList.contains('touch-control')) {
		return true;
	}

	return Boolean(target.closest && target.closest('#touchControls button'));
}

function onTouchStart(event)
{
	// The visible controls have their own handlers. Do not classify their
	// pointer a second time when this event bubbles through the full-screen
	// game-area listener.
	if (isTouchControlEvent(event)) { return; }

	// Keep the active pointer captured so browser gestures do not interrupt the
	// control while the finger is still down. This is especially useful on Safari.
	if (event && typeof event.pointerId === 'number' && event.target && event.target.setPointerCapture) {
		try { event.target.setPointerCapture(event.pointerId); } catch (e) {}
	}

	// Avoid default browser behavior (scroll/selection/zoom) but only when
	// interacting with the full-screen game area. The visible controls keep
	// their own handlers so their normal button behavior remains intact.
	try {
		if (event && event.preventDefault) { event.preventDefault(); }
	} catch (e) {}

	var points = getTouchPoints(event);
	var iMax = points.length;

	for (var i = 0; i < iMax; i++)
	{
		var x = points[i].clientX;
		var y = points[i].clientY;
		var id = points[i].identifier;

		if (gameState == "PLAYING")
		{
			setTouchRegionForPointer(id, x);
		}
		else if (gameState == "PLAYER_DIED_WAIT_FOR_RESETLEVEL" || gameState == "GAME_OVER" || gameState == "LEVEL_COMPLETE_WAIT_FOR_RESET")
		{
			player1_ScreenTouched = true;
		}
	}
}

function onTouchMove(event)
{
	if (isTouchControlEvent(event)) { return; }

	// Prevent the browser from doing its default thing (scroll, zoom)
	if (event && event.preventDefault) { event.preventDefault(); }

	var points = getTouchPoints(event);
	var iMax = points.length;

	for (var i = 0; i < iMax; i++)
	{
		var x = points[i].clientX;
		var id = points[i].identifier;
		if (activeTouchRegions[id] !== undefined) {
			setTouchRegionForPointer(id, x);
		}
	}

	syncTouchButtonState();
}

function onTouchEnd(event)
{
	if (isTouchControlEvent(event)) { return; }

	if (event && typeof event.pointerId === 'number' && event.target && event.target.releasePointerCapture) {
		try { event.target.releasePointerCapture(event.pointerId); } catch (e) {}
	}

	// This listener handles only taps that started in the game area; the
	// visible controls retain their own button event handling.
	try {
		if (event && event.preventDefault) { event.preventDefault(); }
	} catch (e) {}

	var points = getTouchPoints(event);
	var iMax = points.length;

	for (var i = 0; i < iMax; i++)
	{
		var id = points[i].identifier;
		clearTouchButtonForId(id);
	}

	syncTouchButtonState();
}

function onTouchCancel(event)
{
	if (isTouchControlEvent(event)) { return; }

	if (event && typeof event.pointerId === 'number' && event.target && event.target.releasePointerCapture) {
		try { event.target.releasePointerCapture(event.pointerId); } catch (e) {}
	}

	if (event && event.preventDefault) { event.preventDefault(); }

	var points = getTouchPoints(event);
	for (var i = 0; i < points.length; i++)
	{
		clearTouchButtonForId(points[i].identifier);
	}

	syncTouchButtonState();
}

function resetTouchButtons()
{
	activeTouchRegions = {};
	touchButtons.left.pressed = false;
	touchButtons.left.touchId = -1;
	touchButtons.right.pressed = false;
	touchButtons.right.touchId = -1;
	touchButtons.up.pressed = false;
	touchButtons.up.touchId = -1;
	touchButtons.resetlevel.pressed = false;
	touchButtons.resetlevel.touchId = -1;
	touchButtons.continue.pressed = false;
	touchButtons.continue.touchId = -1;

	player1_LeftPressed = false;
	player1_RightPressed = false;
	player1_UpPressed = false;
	player1_ContinuePressed = false;
	player1_ResetLevelPressed = false;
	player1_ScreenTouched = false;

}
