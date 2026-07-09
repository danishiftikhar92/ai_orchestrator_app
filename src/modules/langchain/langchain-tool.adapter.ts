import { Injectable } from '@nestjs/common';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { ToolsService } from '../tools/tools.service';

@Injectable()
export class LangchainToolAdapter {
  constructor(private readonly toolsService: ToolsService) {}

  async createTools(): Promise<DynamicStructuredTool[]> {
    const tools = await this.toolsService.listTools();

    return tools.map(
      (toolDefinition) =>
        new DynamicStructuredTool({
          name: toolDefinition.name,
          description: toolDefinition.description,
          schema: z.object({
            query: z.string().default(''),
            application: z.record(z.string(), z.unknown()).optional(),
          }),
          func: async (input) => {
            const result = await this.toolsService.invoke(
              toolDefinition.name,
              input,
            );
            return result.output;
          },
        }),
    );
  }
}
