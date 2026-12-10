import type {Metadata} from 'next';
import CoachingPreviewClient from '@/components/CoachingPreviewClient';
export const metadata:Metadata={title:'Coaching Solutions Preview | AB3 Soccer Activity Library',description:'Try age-specific coaching recommendations for common youth soccer challenges.',alternates:{canonical:'https://activities.ab3soccer.com/coaching-solutions-preview'}};
export default function Page(){return <CoachingPreviewClient/>;}
