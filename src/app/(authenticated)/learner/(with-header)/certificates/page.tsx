"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { certificateKeys, certificatePdfUrl, certificatesApi } from "@/features/certificates/certificates.api";
import { useAuthStore } from "@/lib/store/auth-store";
import { ModuleSuggestions } from "@/features/plans/components/module-suggestions";

/** The learner's plan certificates, each downloadable as a Phantom King PDF. */
export default function CertificatesPage() {
    const user = useAuthStore((state) => state.user);
    const query = useQuery({ queryKey: [...certificateKeys.mine(), user?.id, user?.role], queryFn: certificatesApi.mine, enabled: !!user });
    const plans = useQuery({ queryKey: [...certificateKeys.all, "plan-progress", user?.id], queryFn: certificatesApi.plans, enabled: !!user });
    const formatDate = (iso: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(iso));

    return (<LearningSurface>
      <LearningPageHeader eyebrow="Achievements" title="My certificates" description={`Complete your purchased plan’s required curriculum and pass its quizzes to earn a plan certificate. Standalone modules and submodules do not issue certificates.${user?.publicId ? ` Your Account ID: ${user.publicId}.` : ""}`}/>
      {query.isLoading ? (<div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-40"/><Skeleton className="h-40"/></div>) : query.isError ? (<Panel className="p-6 text-center">
          <p className="font-medium">Your certificates could not be loaded.</p>
          <Button variant="outline" className="mt-4 gap-2" onClick={() => query.refetch()}><RefreshCw className="h-4 w-4"/>Try again</Button>
        </Panel>) : (query.data ?? []).length === 0 ? (<Panel className="flex flex-col items-center gap-3 p-10 text-center">
          <Award className="h-12 w-12 text-[var(--ls-accent)]"/>
          <p className="text-lg font-semibold">No certificates yet</p>
          <p className="max-w-md text-sm text-[var(--ls-ink-quiet)]">Plan certificates appear after every required module is complete, including the required final quiz scores (at least 85%).</p>
          <Button asChild variant="outline"><Link href="/learner/my-courses">Go to my courses</Link></Button>
        </Panel>) : (<div className="grid gap-4 sm:grid-cols-2">
          {(query.data ?? []).map((certificate) => (<Panel key={certificate.certificateNumber} className="flex flex-col gap-3 p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ls-accent-tint)] text-[var(--ls-accent)]"><Award className="h-6 w-6"/></span>
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{certificate.planName}</p>
                  <p className="text-xs text-[var(--ls-ink-quiet)]">Issued {formatDate(certificate.issuedAt)}{certificate.finalQuizScore !== null ? ` · Lowest final quiz ${certificate.finalQuizScore}%` : ""}</p>
                  <p className="mt-0.5 font-mono text-xs text-[var(--ls-ink-quiet)]">{certificate.certificateNumber}</p>
                </div>
              </div>
              {certificate.currentCurriculumComplete === false && <p className="text-sm text-[var(--ls-ink-quiet)]">{certificate.curriculumUpdated ? "Earned before new lessons were added. The updated curriculum has remaining work." : "Earlier certificate preserved. Current curriculum completion is not verified."}</p>}
              <Button asChild className="mt-auto gap-2 self-start">
                <a href={certificatePdfUrl(certificate.certificateNumber)} download><Download className="h-4 w-4"/>Download PDF</a>
              </Button>
            </Panel>))}
        </div>)}
      {plans.isError && <Panel className="mt-6 p-5"><p>Plan progress could not be loaded.</p><Button variant="outline" onClick={() => plans.refetch()}>Retry plan progress</Button></Panel>}
      {!!plans.data?.length && <section className="mt-8 space-y-3" aria-label="Plan certificate progress"><h2 className="text-lg font-semibold">Your plan progress</h2>{plans.data.map(plan => <Panel key={plan.planId} className="space-y-3 p-5"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{plan.planName}</h3><span className="text-sm">{plan.modulesCompleted}/{plan.modulesTotal} modules complete · {plan.progress}%</span></div><div role="progressbar" aria-label={`${plan.planName} completion`} aria-valuenow={plan.progress} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${plan.progress}%` }}/></div>{plan.modulesTotal === 0 ? <p className="text-sm text-muted-foreground">No published video curriculum is available for this plan yet.</p> : plan.nextModule ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" href={`/learner/courses/${plan.nextModule.courseId}/watch`}>Continue: {plan.nextModule.title}</Link> : <p className="text-sm text-emerald-700 dark:text-emerald-400">Plan completed · Certificate ready above</p>}</Panel>)}</section>}
      <ModuleSuggestions className="mt-8"/>
    </LearningSurface>);
}
