import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayDisconnect,
  OnGatewayConnection,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' },
})
export class SignalGateway implements OnGatewayDisconnect, OnGatewayConnection {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('SignalGateway');

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  @SubscribeMessage('join-room')
  handleJoin(@ConnectedSocket() client: Socket, @MessageBody() roomId: string) {
    this.logger.log(
      `Client ${client.id} joining room: "${roomId}" (type: ${typeof roomId})`,
    );
    client.join(roomId);
    client.data.roomId = roomId;

    const room = this.server.sockets.adapter.rooms.get(roomId);
    const size = room ? room.size : 0;
    this.logger.log(`Room "${roomId}" now has ${size} clients`);

    if (room && room.size === 2) {
      this.logger.log(
        `Room "${roomId}" is full — sending ready to first client`,
      );
      client.to(roomId).emit('ready');
    }
  }

  @SubscribeMessage('offer')
  handleOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; sdp: RTCSessionDescriptionInit },
  ) {
    client.to(data.roomId).emit('offer', data.sdp);
  }

  @SubscribeMessage('answer')
  handleAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; sdp: RTCSessionDescriptionInit },
  ) {
    client.to(data.roomId).emit('answer', data.sdp);
  }

  @SubscribeMessage('ice-candidate')
  handleIceCandidate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; candidate: RTCIceCandidateInit },
  ) {
    client.to(data.roomId).emit('ice-candidate', data.candidate);
  }

  handleDisconnect(client: Socket) {
    const roomId = client.data.roomId;
    if (roomId) {
      client.to(roomId).emit('peer-left');
    }
  }
}
