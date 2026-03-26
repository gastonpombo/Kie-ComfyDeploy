import {
    IExecuteFunctions,
    INodeExecutionData,
    INodeType,
    INodeTypeDescription,
    NodeOperationError,
} from 'n8n-workflow';
import axios from 'axios';
import FormData from 'form-data';

const IMAGE_MODELS = ['nano-banana-pro', 'nano-banana-2', 'seedream/4.5-text-to-image'];
const GEMINI_MODELS = ['gemini-2.5-pro', 'gemini-3-flash', 'gemini-3.1-pro'];
const CLAUDE_MODELS = ['claude-haiku-4-5', 'claude-sonnet-4-6', 'claude-opus-4-6'];

export class KieModels implements INodeType {
    description: INodeTypeDescription = {
        displayName: 'Kie Models',
        name: 'kieModels',
        icon: 'file:kie.svg',
        group: ['transform'],
        version: 1,
        description: 'Generate images or chat with AI models via Kie AI',
        defaults: {
            name: 'Kie Models',
        },
        inputs: ['main'],
        outputs: ['main'],
        credentials: [
            {
                name: 'kieApi',
                required: true,
            },
        ],
        properties: [
            // ── Model selector ──────────────────────────────────────────────
            {
                displayName: 'Model',
                name: 'model',
                type: 'options',
                options: [
                    // Image generation
                    { name: 'Nano Banana Pro (Image)', value: 'nano-banana-pro' },
                    { name: 'Nano Banana 2 (Image)', value: 'nano-banana-2' },
                    { name: 'Seedream 4.5 (Image)', value: 'seedream/4.5-text-to-image' },
                    // Gemini chat
                    { name: 'Gemini 2.5 Pro (Chat)', value: 'gemini-2.5-pro' },
                    { name: 'Gemini 3 Flash (Chat)', value: 'gemini-3-flash' },
                    { name: 'Gemini 3.1 Pro (Chat)', value: 'gemini-3.1-pro' },
                    // Claude chat
                    { name: 'Claude Haiku 4.5 (Chat)', value: 'claude-haiku-4-5' },
                    { name: 'Claude Sonnet 4.6 (Chat)', value: 'claude-sonnet-4-6' },
                    { name: 'Claude Opus 4.6 (Chat)', value: 'claude-opus-4-6' },
                ],
                default: 'nano-banana-pro',
                description: 'Select the model to use',
            },

            // ── Shared prompt ────────────────────────────────────────────────
            {
                displayName: 'Prompt',
                name: 'prompt',
                type: 'string',
                typeOptions: { rows: 4 },
                default: '',
                required: true,
                displayOptions: {
                    show: { model: IMAGE_MODELS },
                },
                description: 'Text prompt for image generation',
            },

            // ── Nano Banana Pro params ────────────────────────────────────────
            {
                displayName: 'Aspect Ratio',
                name: 'aspectRatioNano',
                type: 'options',
                displayOptions: { show: { model: ['nano-banana-pro'] } },
                options: [
                    { name: 'Auto', value: 'auto' },
                    { name: '1:1', value: '1:1' },
                    { name: '16:9', value: '16:9' },
                    { name: '9:16', value: '9:16' },
                    { name: '4:3', value: '4:3' },
                    { name: '3:4', value: '3:4' },
                    { name: '3:2', value: '3:2' },
                    { name: '2:3', value: '2:3' },
                    { name: '4:5', value: '4:5' },
                    { name: '5:4', value: '5:4' },
                    { name: '21:9', value: '21:9' },
                ],
                default: 'auto',
                description: 'Aspect ratio for the generated image',
            },
            {
                displayName: 'Resolution',
                name: 'resolution',
                type: 'options',
                displayOptions: { show: { model: ['nano-banana-pro', 'nano-banana-2'] } },
                options: [
                    { name: '1K', value: '1K' },
                    { name: '2K', value: '2K' },
                    { name: '4K', value: '4K' },
                ],
                default: '1K',
                description: 'Output resolution',
            },
            {
                displayName: 'Output Format',
                name: 'outputFormat',
                type: 'options',
                displayOptions: { show: { model: ['nano-banana-pro', 'nano-banana-2'] } },
                options: [
                    { name: 'PNG', value: 'png' },
                    { name: 'JPG', value: 'jpg' },
                ],
                default: 'png',
                description: 'Output image format',
            },
            {
                displayName: 'Image Inputs',
                name: 'imageInputProperties',
                type: 'string',
                displayOptions: { show: { model: ['nano-banana-pro'] } },
                default: '',
                description: 'Comma-separated binary property names or image URLs to use as reference (up to 8)',
            },

            // ── Nano Banana 2 params ─────────────────────────────────────────
            {
                displayName: 'Aspect Ratio',
                name: 'aspectRatioNano2',
                type: 'options',
                displayOptions: { show: { model: ['nano-banana-2'] } },
                options: [
                    { name: 'Auto', value: 'auto' },
                    { name: '1:1', value: '1:1' },
                    { name: '16:9', value: '16:9' },
                    { name: '9:16', value: '9:16' },
                    { name: '4:3', value: '4:3' },
                    { name: '3:4', value: '3:4' },
                    { name: '3:2', value: '3:2' },
                    { name: '2:3', value: '2:3' },
                    { name: '4:5', value: '4:5' },
                    { name: '5:4', value: '5:4' },
                    { name: '21:9', value: '21:9' },
                    { name: '1:4', value: '1:4' },
                    { name: '4:1', value: '4:1' },
                    { name: '1:8', value: '1:8' },
                    { name: '8:1', value: '8:1' },
                ],
                default: 'auto',
                description: 'Aspect ratio for the generated image',
            },
            {
                displayName: 'Image Inputs',
                name: 'imageInputPropertiesNano2',
                type: 'string',
                displayOptions: { show: { model: ['nano-banana-2'] } },
                default: '',
                description: 'Comma-separated binary property names or image URLs to use as reference (up to 14)',
            },

            // ── Seedream params ──────────────────────────────────────────────
            {
                displayName: 'Aspect Ratio',
                name: 'aspectRatioSeedream',
                type: 'options',
                displayOptions: { show: { model: ['seedream/4.5-text-to-image'] } },
                options: [
                    { name: '1:1', value: '1:1' },
                    { name: '16:9', value: '16:9' },
                    { name: '9:16', value: '9:16' },
                    { name: '4:3', value: '4:3' },
                    { name: '3:4', value: '3:4' },
                    { name: '3:2', value: '3:2' },
                    { name: '2:3', value: '2:3' },
                    { name: '21:9', value: '21:9' },
                ],
                default: '16:9',
                description: 'Aspect ratio for the generated image',
            },
            {
                displayName: 'Quality',
                name: 'qualitySeedream',
                type: 'options',
                displayOptions: { show: { model: ['seedream/4.5-text-to-image'] } },
                options: [
                    { name: 'Basic', value: 'basic' },
                    { name: 'High', value: 'high' },
                ],
                default: 'high',
                description: 'Generation quality',
            },

            // ── Chat: shared params ──────────────────────────────────────────
            {
                displayName: 'System Message',
                name: 'systemMessage',
                type: 'string',
                typeOptions: { rows: 3 },
                displayOptions: { show: { model: [...GEMINI_MODELS, ...CLAUDE_MODELS] } },
                default: '',
                description: 'Optional system / developer instruction',
            },
            {
                displayName: 'User Message',
                name: 'userMessage',
                type: 'string',
                typeOptions: { rows: 5 },
                required: true,
                displayOptions: { show: { model: [...GEMINI_MODELS, ...CLAUDE_MODELS] } },
                default: '',
                description: 'The user message to send to the model',
            },

            // ── Chat: Gemini-only params ──────────────────────────────────────
            {
                displayName: 'Include Thoughts',
                name: 'includeThoughts',
                type: 'boolean',
                displayOptions: { show: { model: GEMINI_MODELS } },
                default: false,
                description: 'Whether to include reasoning thoughts in the response',
            },
            {
                displayName: 'Reasoning Effort',
                name: 'reasoningEffort',
                type: 'options',
                displayOptions: { show: { model: GEMINI_MODELS } },
                options: [
                    { name: 'High', value: 'high' },
                    { name: 'Low', value: 'low' },
                ],
                default: 'high',
                description: 'Trade-off between speed and problem-solving depth',
            },

            // ── Chat: Claude-only params ──────────────────────────────────────
            {
                displayName: 'Thinking',
                name: 'thinkingFlag',
                type: 'boolean',
                displayOptions: { show: { model: CLAUDE_MODELS } },
                default: false,
                description: 'Whether to enable extended thinking for Claude',
            },
        ],
    };

    async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
        const items = this.getInputData();
        const returnData: INodeExecutionData[] = [];

        for (let i = 0; i < items.length; i++) {
            try {
                const credentials = await this.getCredentials('kieApi', i);
                const apiKey = credentials.apiKey as string;

                if (!apiKey) {
                    throw new Error('No API Key was provided in credentials');
                }

                const model = this.getNodeParameter('model', i) as string;

                // ── IMAGE GENERATION ────────────────────────────────────────
                if (IMAGE_MODELS.includes(model)) {
                    const prompt = this.getNodeParameter('prompt', i) as string;
                    const inputPayload: any = { prompt };
                    const imageInputUrls: string[] = [];

                    if (model === 'nano-banana-pro') {
                        inputPayload.aspect_ratio = this.getNodeParameter('aspectRatioNano', i) as string;
                        inputPayload.resolution = this.getNodeParameter('resolution', i) as string;
                        inputPayload.output_format = this.getNodeParameter('outputFormat', i) as string;

                        const imageInputPropsRaw = this.getNodeParameter('imageInputProperties', i) as string;
                        await collectImageUrls(this, i, apiKey, imageInputPropsRaw, imageInputUrls);

                        if (imageInputUrls.length > 0) {
                            inputPayload.image_input = imageInputUrls.slice(0, 8);
                        }

                    } else if (model === 'nano-banana-2') {
                        inputPayload.aspect_ratio = this.getNodeParameter('aspectRatioNano2', i) as string;
                        inputPayload.resolution = this.getNodeParameter('resolution', i) as string;
                        inputPayload.output_format = this.getNodeParameter('outputFormat', i) as string;

                        const imageInputPropsRaw = this.getNodeParameter('imageInputPropertiesNano2', i) as string;
                        await collectImageUrls(this, i, apiKey, imageInputPropsRaw, imageInputUrls);

                        if (imageInputUrls.length > 0) {
                            inputPayload.image_input = imageInputUrls.slice(0, 14);
                        }

                    } else if (model === 'seedream/4.5-text-to-image') {
                        inputPayload.aspect_ratio = this.getNodeParameter('aspectRatioSeedream', i) as string;
                        inputPayload.quality = this.getNodeParameter('qualitySeedream', i) as string;
                    }

                    // Create task
                    const createResponse = await axios.post('https://api.kie.ai/api/v1/jobs/createTask', {
                        model,
                        input: inputPayload,
                    }, {
                        headers: {
                            'Authorization': `Bearer ${apiKey}`,
                            'Content-Type': 'application/json',
                        },
                    });

                    if (createResponse.data?.code !== 200) {
                        throw new Error(`Task creation failed: ${createResponse.data?.message || createResponse.data?.msg}`);
                    }

                    const taskId = createResponse.data.data.taskId;

                    // Poll for completion
                    let recordData: any = null;
                    const startTime = Date.now();
                    const timeoutMs = 600000;

                    while (true) {
                        if (Date.now() - startTime > timeoutMs) {
                            throw new Error(`Task polling timed out after ${timeoutMs / 1000}s`);
                        }

                        await new Promise(resolve => setTimeout(resolve, 10000));

                        const recordResponse = await axios.get('https://api.kie.ai/api/v1/jobs/recordInfo', {
                            params: { taskId },
                            headers: { 'Authorization': `Bearer ${apiKey}` },
                        });

                        if (recordResponse.data?.code !== 200) {
                            throw new Error(`Polling failed: ${recordResponse.data?.message || recordResponse.data?.msg}`);
                        }

                        recordData = recordResponse.data.data;
                        const state = recordData.state;

                        if (state === 'success') break;
                        if (state === 'fail') {
                            throw new Error(`Task failed: ${recordData.failMsg || recordData.msg || 'Unknown error'}`);
                        }
                    }

                    // Determine result URL
                    let resultUrl = '';
                    if (recordData.result && typeof recordData.result === 'string' && recordData.result.startsWith('http')) {
                        resultUrl = recordData.result;
                    } else if (recordData.files && Array.isArray(recordData.files) && recordData.files.length > 0 && recordData.files[0].url) {
                        resultUrl = recordData.files[0].url;
                    } else {
                        throw new Error('Could not find result URL in completed task data.');
                    }

                    // Download result
                    const imageResponse = await axios.get(resultUrl, { responseType: 'arraybuffer' });
                    const mimeType = imageResponse.headers['content-type'] || 'image/png';
                    const fileExt = mimeType.split('/')[1] || 'png';
                    const base64Data = Buffer.from(imageResponse.data, 'binary').toString('base64');

                    returnData.push({
                        json: {
                            taskId: recordData.taskId,
                            state: recordData.state,
                            model: recordData.model,
                            prompt,
                            resultUrl,
                            cost: recordData.cost,
                            creditsRemaining: recordData.creditsRemaining,
                        },
                        binary: {
                            output_image: {
                                data: base64Data,
                                mimeType,
                                fileName: `kie_${recordData.taskId}.${fileExt}`,
                            },
                        },
                    });

                // ── GEMINI CHAT ─────────────────────────────────────────────
                } else if (GEMINI_MODELS.includes(model)) {
                    const systemMessage = this.getNodeParameter('systemMessage', i) as string;
                    const userMessage = this.getNodeParameter('userMessage', i) as string;
                    const includeThoughts = this.getNodeParameter('includeThoughts', i) as boolean;
                    const reasoningEffort = this.getNodeParameter('reasoningEffort', i) as string;

                    const messages: any[] = [];
                    if (systemMessage) {
                        messages.push({ role: 'system', content: systemMessage });
                    }
                    messages.push({ role: 'user', content: userMessage });

                    const chatResponse = await axios.post(
                        `https://api.kie.ai/${model}/v1/chat/completions`,
                        {
                            messages,
                            stream: false,
                            include_thoughts: includeThoughts,
                            reasoning_effort: reasoningEffort,
                        },
                        {
                            headers: {
                                'Authorization': `Bearer ${apiKey}`,
                                'Content-Type': 'application/json',
                            },
                        },
                    );

                    const choice = chatResponse.data?.choices?.[0];
                    const responseText = choice?.message?.content ?? '';
                    const thoughts = choice?.message?.thoughts ?? null;

                    returnData.push({
                        json: {
                            model,
                            role: choice?.message?.role ?? 'assistant',
                            content: responseText,
                            thoughts,
                            finish_reason: choice?.finish_reason,
                            usage: chatResponse.data?.usage,
                            id: chatResponse.data?.id,
                        },
                    });

                // ── CLAUDE CHAT ─────────────────────────────────────────────
                } else if (CLAUDE_MODELS.includes(model)) {
                    const systemMessage = this.getNodeParameter('systemMessage', i) as string;
                    const userMessage = this.getNodeParameter('userMessage', i) as string;
                    const thinkingFlag = this.getNodeParameter('thinkingFlag', i) as boolean;

                    const body: any = {
                        model,
                        messages: [{ role: 'user', content: userMessage }],
                        stream: false,
                        thinkingFlag,
                    };
                    if (systemMessage) {
                        body.system = systemMessage;
                    }

                    const claudeResponse = await axios.post(
                        'https://api.kie.ai/claude/v1/messages',
                        body,
                        {
                            headers: {
                                'Authorization': `Bearer ${apiKey}`,
                                'Content-Type': 'application/json',
                            },
                        },
                    );

                    const content = claudeResponse.data?.content ?? [];
                    const textBlock = content.find((b: any) => b.type === 'text');
                    const thinkingBlock = content.find((b: any) => b.type === 'thinking');

                    returnData.push({
                        json: {
                            model: claudeResponse.data?.model ?? model,
                            role: claudeResponse.data?.role ?? 'assistant',
                            content: textBlock?.text ?? '',
                            thinking: thinkingBlock?.thinking ?? null,
                            stop_reason: claudeResponse.data?.stop_reason,
                            usage: claudeResponse.data?.usage,
                            credits_consumed: claudeResponse.data?.credits_consumed,
                            id: claudeResponse.data?.id,
                        },
                    });

                } else {
                    throw new Error(`Unknown model: ${model}`);
                }

            } catch (error: any) {
                if (this.continueOnFail()) {
                    returnData.push({ json: { error: error.message } });
                    continue;
                }
                throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
            }
        }

        return [returnData];
    }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function collectImageUrls(
    context: IExecuteFunctions,
    itemIndex: number,
    apiKey: string,
    rawInput: string,
    out: string[],
): Promise<void> {
    if (!rawInput) return;

    const props = rawInput.split(',').map(p => p.trim()).filter(Boolean);

    for (const prop of props) {
        if (prop.startsWith('http://') || prop.startsWith('https://')) {
            out.push(prop);
        } else {
            const binaryData = context.helpers.assertBinaryData(itemIndex, prop);
            const fileBuffer = await context.helpers.getBinaryDataBuffer(itemIndex, prop);

            const formData = new FormData();
            formData.append('file', fileBuffer, {
                filename: binaryData.fileName || 'image.png',
                contentType: binaryData.mimeType,
            });

            const uploadResponse = await axios.post('https://api.kie.ai/api/v1/files/upload', formData, {
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    ...formData.getHeaders(),
                },
            });

            if (uploadResponse.data?.code !== 200) {
                throw new Error(`Upload failed: ${uploadResponse.data?.message || uploadResponse.data?.msg}`);
            }

            out.push(uploadResponse.data.data.url);
        }
    }
}
