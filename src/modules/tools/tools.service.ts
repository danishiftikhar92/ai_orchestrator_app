import { Inject, Injectable } from '@nestjs/common';
import { TOOL_REGISTRY } from '../../common/constants/injection-tokens';
import {
  IToolRegistry,
  ToolDefinition,
  ToolInvocationResult,
} from '../../interfaces/tool.interface';

@Injectable()
export class ToolsService {
  constructor(
    @Inject(TOOL_REGISTRY)
    private readonly toolRegistry: IToolRegistry,
  ) {}

  listTools(): Promise<ToolDefinition[]> {
    return this.toolRegistry.listTools();
  }

  invoke(
    toolName: string,
    input: Record<string, unknown>,
  ): Promise<ToolInvocationResult> {
    return this.toolRegistry.invoke(toolName, input);
  }
}
