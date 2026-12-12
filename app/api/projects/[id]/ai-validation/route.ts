import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Project from '@/models/Project';
import { requireUser } from '@/lib/session';
import {
  buildProjectValidationInput,
  generateProjectValidation,
  heuristicProjectValidation,
} from '@/lib/project-validation';

/**
 * AI validation and report for one project.
 *
 * GET is public and returns the stored report. If a project has never been
 * reviewed (for example, a project created before this feature), the
 * deterministic reviewer writes a report on first view, so every project on
 * the board always has one.
 *
 * POST regenerates with the live model when one is configured. It requires a
 * signed-in user so the endpoint cannot be used anonymously to burn API spend.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: 'Project not found.' },
        { status: 404 }
      );
    }

    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json(
        { success: false, message: 'Project not found.' },
        { status: 404 }
      );
    }

    let validation: any = project.aiValidation || null;
    if (!validation) {
      validation = heuristicProjectValidation(
        await buildProjectValidationInput(project.toObject(), id)
      );
      await Project.updateOne({ _id: id }, { $set: { aiValidation: validation } });
    }

    return NextResponse.json({ success: true, validation });
  } catch (error: any) {
    console.error('Error loading project validation:', error);
    return NextResponse.json(
      { success: false, message: 'Could not load the AI validation report.' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const auth = await requireUser(req);
    if (!auth.user) return auth.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: 'Project not found.' },
        { status: 404 }
      );
    }

    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json(
        { success: false, message: 'Project not found.' },
        { status: 404 }
      );
    }

    const validation = await generateProjectValidation(
      await buildProjectValidationInput(project.toObject(), id)
    );
    await Project.updateOne({ _id: id }, { $set: { aiValidation: validation } });

    return NextResponse.json({
      success: true,
      validation,
      message: 'AI validation report regenerated.',
    });
  } catch (error: any) {
    console.error('Error regenerating project validation:', error);
    return NextResponse.json(
      { success: false, message: 'Could not regenerate the AI validation report.' },
      { status: 500 }
    );
  }
}
