import { OnQueueFailed, Process, Processor } from '@nestjs/bull'
import { Logger } from '@nestjs/common'
import { Job } from 'bull'

@Processor('billing-notifications')
export class BillingNotificationsProcessor {
  private readonly logger = new Logger(BillingNotificationsProcessor.name)

  @Process('send-billing-notification')
  async handleBillingNotification(job: Job) {
    // Polar.sh email promotions removed; in-app notifications are persisted
    // by BillingNotificationsService.notifyOnce before enqueueing.
    this.logger.debug(
      `Processed DuckPay billing notification job ${job.id} (${job.data?.type ?? 'unknown'})`,
    )
    return { ok: true }
  }

  @OnQueueFailed()
  onFailed(job: Job, err: Error) {
    this.logger.warn(
      `Billing notification job ${job?.id} failed: ${err?.message}`,
    )
  }
}
