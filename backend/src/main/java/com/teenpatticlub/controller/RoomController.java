package com.teenpatticlub.controller;

import com.teenpatticlub.dto.CreateRoomRequest;
import com.teenpatticlub.dto.JoinRoomRequest;
import com.teenpatticlub.dto.RoomCredentialsResponse;
import com.teenpatticlub.dto.RoomStateView;
import com.teenpatticlub.model.Room;
import com.teenpatticlub.service.GameService;
import com.teenpatticlub.service.RateLimiterService;
import com.teenpatticlub.service.RoomManager;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomManager roomManager;
    private final GameService gameService;
    private final RateLimiterService rateLimiter;

    public RoomController(RoomManager roomManager, GameService gameService, RateLimiterService rateLimiter) {
        this.roomManager = roomManager;
        this.gameService = gameService;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomCredentialsResponse createRoom(@Valid @RequestBody CreateRoomRequest req, HttpServletRequest httpReq) {
        rateLimiter.checkLimit("create:" + clientKey(httpReq), 15, 60);
        return roomManager.createRoom(req);
    }

    @PostMapping("/join")
    public RoomCredentialsResponse joinRoom(@Valid @RequestBody JoinRoomRequest req, HttpServletRequest httpReq) {
        rateLimiter.checkLimit("join:" + clientKey(httpReq), 30, 60);
        return roomManager.joinRoom(req);
    }

    @GetMapping("/{code}/state")
    public RoomStateView getState(
            @PathVariable String code,
            @RequestHeader("X-Player-Id") String playerId,
            @RequestHeader("X-Session-Token") String sessionToken
    ) {
        Room room = roomManager.getRoomOrThrow(code);
        var player = room.findPlayerBySessionToken(sessionToken);
        var spec = room.findSpectatorBySessionToken(sessionToken);
        boolean validPlayer = player.isPresent() && player.get().getId().equals(playerId);
        boolean validSpec = spec.isPresent() && spec.get().id().equals(playerId);
        if (!validPlayer && !validSpec) {
            throw new SecurityException("Invalid session token or player ID mismatch");
        }
        return gameService.buildStateFor(room, playerId);
    }

    private String clientKey(HttpServletRequest req) {
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
