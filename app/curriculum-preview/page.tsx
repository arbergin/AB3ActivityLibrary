import type { Metadata } from 'next';
import CurriculumPreviewClient from '@/components/CurriculumPreviewClient';
export const metadata:Metadata={title:'U8–U13 Development Curriculum Preview | AB3 Soccer Activity Library',description:'Explore age-specific technical and game intelligence milestones with an interactive preview of the AB3 soccer curriculum.',alternates:{canonical:'https://activities.ab3soccer.com/curriculum-preview'}};
export default function Page(){return <CurriculumPreviewClient/>;}
