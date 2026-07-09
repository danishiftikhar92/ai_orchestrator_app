import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { CancelOrchestrationDto } from '../../dto/orchestrator/cancel-orchestration.dto';
import { OrchestratorConfigDto } from '../../dto/orchestrator/orchestrator-config.dto';
import { OrchestrationResponseDto } from '../../dto/orchestrator/orchestration-response.dto';
import { RunOrchestrationDto } from '../../dto/orchestrator/run-orchestration.dto';
import { StreamEvent } from '../../types/stream.types';
import { ActiveRunService } from './active-run.service';
import { OrchestratorService } from './orchestrator.service';

@Controller('orchestrator')
export class OrchestratorController {
  constructor(
    private readonly orchestratorService: OrchestratorService,
    private readonly activeRunService: ActiveRunService,
  ) {}

  @Get('config')
  getConfig(): OrchestratorConfigDto {
    return this.orchestratorService.getConfig();
  }

  @Post('run')
  run(@Body() dto: RunOrchestrationDto): Promise<OrchestrationResponseDto> {
    return this.orchestratorService.run(dto);
  }

  @Post('run/stream')
  async runStream(
    @Body() dto: RunOrchestrationDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const controller = new AbortController();
    let requestId: string | undefined;
    req.on('close', () => {
      if (requestId) {
        this.activeRunService.cancel(requestId);
      } else {
        controller.abort();
      }
    });

    try {
      for await (const event of this.orchestratorService.runStream(
        dto,
        controller.signal,
      )) {
        if (event.type === 'meta' && typeof event.data.requestId === 'string') {
          requestId = event.data.requestId;
          this.activeRunService.register(requestId, controller);
        }
        this.writeEvent(res, event);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown streaming error';
      this.writeEvent(res, {
        type: 'error',
        data: { message },
      });
    } finally {
      if (requestId) {
        this.activeRunService.unregister(requestId);
      }
      res.end();
    }
  }

  @Post('cancel')
  cancel(@Body() dto: CancelOrchestrationDto): { cancelled: boolean } {
    return this.orchestratorService.cancel(dto);
  }

  private writeEvent(res: Response, event: StreamEvent): void {
    res.write(
      `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`,
    );
  }
}
