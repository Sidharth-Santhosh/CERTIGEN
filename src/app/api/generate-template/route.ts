import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const apiKey = process.env.HUGGINGFACE_API_KEY;

    if (!apiKey || apiKey === 'your_hugging_face_api_key_here') {
      return NextResponse.json(
        { error: 'Hugging Face API key is not configured.' },
        { status: 500 }
      );
    }

    // Attempting up to 2 times to handle cold starts (model loading 503)
    let response;
    for (let attempts = 0; attempts < 2; attempts++) {
      response = await fetch(
        'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          method: 'POST',
          body: JSON.stringify({ inputs: prompt }),
        }
      );

      if (response.status === 503) {
        // Model is loading, wait 3 seconds and retry
        const data = await response.json().catch(() => ({}));
        const waitTime = data.estimated_time ? data.estimated_time * 1000 : 3000;
        await new Promise((resolve) => setTimeout(resolve, Math.min(waitTime, 5000)));
        continue;
      }
      
      break;
    }

    if (!response || !response.ok) {
      const errorText = await response?.text();
      const status = response?.status || 500;
      
      console.error('Hugging Face API Error:', status, errorText);

      return NextResponse.json(
        { error: 'Failed to generate image from AI API.', details: errorText },
        { status }
      );
    }

    // Success - retrieve blob from response
    const imageBlob = await response.blob();
    const arrayBuffer = await imageBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Provide the generated image as a PNG content type
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error: any) {
    console.error('Internal Server Error:', error);
    return NextResponse.json({ error: 'Internal server error occurred.' }, { status: 500 });
  }
}
