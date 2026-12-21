import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  getHealth() {
    const dbConnected = this.connection.readyState === 1;
    return {
      status: dbConnected ? 'ok' : 'degraded',
      service: 'hagaty-api',
      database: {
        connected: dbConnected,
        readyState: this.connection.readyState,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
