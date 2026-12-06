import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService extends Redis implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor() {
    super(process.env.REDIS_URL ?? 'redis://localhost:6379', {
      // Fail fast instead of queueing commands while disconnected: Redis is
      // only a cache here, so callers should fall through to the system of
      // record rather than hang waiting for a reconnect.
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
    });
    // Without a listener ioredis reports every failed reconnect attempt as an
    // "Unhandled error event"; route it through Nest's logger instead.
    this.on('error', (error: Error) => {
      this.logger.warn(`Redis connection error: ${error.message}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.quit();
  }
}
