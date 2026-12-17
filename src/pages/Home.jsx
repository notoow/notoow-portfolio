import React, { Suspense, lazy, startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import CursorGlow from '../components/CursorGlow';
import { useResponsive } from '../hooks/useResponsive';

class SceneBoundary extends React.Component {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch() {
        this.props.onFailure();
    }

    render() {
        return this.state.failed ? null : this.props.children;
    }
}

const loadHeroScene = () => import('../components/HeroScene');
const LazyHeroScene = lazy(loadHeroScene);

/* ═══════════════════════════════════════════
   HOME — Cinematic 3D Landing
   ═══════════════════════════════════════════ */

export default function Home() {
    const [shouldRenderScene, setShouldRenderScene] = useState(false);
    const [sceneReady, setSceneReady] = useState(false);
    const [sceneProgress, setSceneProgress] = useState(0);
    const { isMobile } = useResponsive();
    const handleSceneReady = useCallback(() => setSceneReady(true), []);
    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);
    const parallaxX = useSpring(mouseX, { stiffness: 260, damping: 28, mass: 0.2 });
    const parallaxY = useSpring(mouseY, { stiffness: 260, damping: 28, mass: 0.2 });
    const displaySceneProgress = sceneReady ? 100 : sceneProgress;

    useEffect(() => {
        const handler = (e) => {
            mouseX.set((e.clientX / window.innerWidth - 0.5) * 2);
            mouseY.set((e.clientY / window.innerHeight - 0.5) * 2);
        };
        window.addEventListener('mousemove', handler);
        return () => {
            window.removeEventListener('mousemove', handler);
            mouseX.set(0);
            mouseY.set(0);
        };
    }, [mouseX, mouseY]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            const hash = window.location.hash.replace('#', '');

            if (!hash || hash === 'home') {
                window.scrollTo({ top: 0, behavior: 'auto' });
                return;
            }

            const target = document.getElementById(hash);
            if (target) {
                target.scrollIntoView({ block: 'start', behavior: 'auto' });
            }
        }, 60);

        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        let frameId = 0;
        let timeoutId = 0;

        frameId = window.requestAnimationFrame(() => {
            const gl = document.createElement('canvas').getContext('webgl2');
            if (!gl) {
                setSceneReady(true);
                return;
            }
            gl.getExtension('WEBGL_lose_context')?.loseContext();
            timeoutId = window.setTimeout(() => {
                setSceneProgress(8);
                startTransition(() => {
                    setShouldRenderScene(true);
                });
            }, 120);
        });

        return () => {
            window.cancelAnimationFrame(frameId);
            window.clearTimeout(timeoutId);
        };
    }, []);

    useEffect(() => {
        if (!shouldRenderScene) return undefined;
        if (sceneReady) return undefined;

        const intervalId = window.setInterval(() => {
            setSceneProgress((previous) => {
                if (previous >= 92) return previous;
                return previous + Math.max(2, (92 - previous) * 0.18);
            });
        }, 90);

        const deadline = window.setTimeout(() => {
            setShouldRenderScene(false);
            setSceneReady(true);
        }, 15000);
        return () => {
            window.clearInterval(intervalId);
            window.clearTimeout(deadline);
        };
    }, [sceneReady, shouldRenderScene]);

    return (
        <div id="home" style={{
            background: 'var(--bg-void)', color: 'var(--text-hero)',
            minHeight: '100vh', overflow: 'hidden', cursor: 'auto',
        }}>
            <CursorGlow />
            <CinematicHero
                isMobile={isMobile}
                shouldRenderScene={shouldRenderScene}
                sceneReady={sceneReady}
                onSceneReady={handleSceneReady}
                sceneProgress={displaySceneProgress}
                parallaxX={parallaxX}
                parallaxY={parallaxY}
            />
            <RollingStrip />
            <BentoPreview />
            <MinimalFooter />
        </div>
    );
}

/* ─── CINEMATIC 3D HERO ─── */
function CinematicHero({
    isMobile,
    shouldRenderScene,
    sceneReady,
    onSceneReady,
    sceneProgress,
    parallaxX,
    parallaxY,
}) {
    const [time, setTime] = useState('');
    const containerRef = useRef(null);
    const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start start', 'end start'] });
    const heroScale = useTransform(scrollYProgress, [0, 1], [1, 0.92]);
    const heroOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
    const titleX = useTransform(parallaxX, (value) => value * 5);
    const titleY = useTransform(parallaxY, (value) => value * 3);

    useEffect(() => {
        const update = () => {
            const d = new Date();
            setTime(d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' }));
        };
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, []);

    return (
        <section ref={containerRef} style={{
            height: '100vh', display: 'flex', flexDirection: 'column',
            justifyContent: 'center', position: 'relative', overflow: 'hidden',
        }}>
            {/* 3D Scene (behind everything) */}
            {shouldRenderScene && (
                <SceneBoundary onFailure={onSceneReady}>
                    <Suspense fallback={null}>
                        <LazyHeroScene isMobile={isMobile} onReady={onSceneReady} />
                    </Suspense>
                </SceneBoundary>
            )}

            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 1,
                    pointerEvents: 'none',
                    background: 'radial-gradient(circle at 50% 45%, rgba(224,90,58,0.16), transparent 34%), radial-gradient(circle at 62% 54%, rgba(93,184,168,0.10), transparent 30%)',
                    opacity: sceneReady ? 0 : 1,
                    transition: 'opacity 0.8s var(--ease-expo)',
                }}
            />

            {!sceneReady && (
                <div style={{
                    position: 'absolute',
                    left: isMobile ? '50%' : 'auto',
                    right: isMobile ? 'auto' : '3rem',
                    transform: isMobile ? 'translateX(-50%)' : 'none',
                    bottom: isMobile ? '6.6rem' : '9rem',
                    width: isMobile ? 'min(240px, calc(100vw - 2rem))' : 'min(260px, 22vw)',
                    zIndex: 11,
                    pointerEvents: 'none',
                    textAlign: isMobile ? 'center' : 'left',
                }}>
                    <div style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.62rem',
                        letterSpacing: '0.18em',
                        color: 'var(--text-muted)',
                        marginBottom: '0.6rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.8rem',
                    }}>
                        <span>LOADING 3D</span>
                        <span>{Math.round(sceneProgress)}%</span>
                    </div>
                    <div style={{
                        position: 'relative',
                        height: '3px',
                        borderRadius: '999px',
                        background: 'rgba(255,255,255,0.08)',
                        overflow: 'hidden',
                    }}>
                        <div style={{
                            position: 'absolute',
                            inset: 0,
                            width: `${Math.max(sceneProgress, 6)}%`,
                            borderRadius: '999px',
                            background: 'linear-gradient(90deg, var(--accent), #F5A87A)',
                            transition: 'width 0.22s ease-out, opacity 0.3s ease-out',
                            opacity: sceneReady ? 0 : 1,
                        }} />
                    </div>
                </div>
            )}

            {/* Noise grain */}
            <div style={{
                position: 'absolute', inset: 0, zIndex: 2, opacity: 0.03, pointerEvents: 'none',
                backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                backgroundSize: '128px',
            }} />

            {/* Top bar */}
            <motion.div style={{ opacity: heroOpacity }}>
                <div style={{
                    position: 'absolute', top: 0, left: 0, right: 0,
                    padding: isMobile ? '1.25rem 1rem' : '2rem 3rem',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    zIndex: 10,
                }}>
                    <a href="#home" style={{
                        fontFamily: 'var(--font-en)', fontSize: '1.5rem',
                        fontWeight: 700, letterSpacing: '-0.02em',
                        color: 'var(--text-hero)', textDecoration: 'none',
                    }}>
                        notoow<span style={{ color: 'var(--accent)' }}>.</span>
                    </a>
                    <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.75rem' : '2rem' }}>
                        <span style={{
                            fontFamily: 'var(--font-mono)', fontSize: '0.65rem',
                            color: 'var(--text-muted)', letterSpacing: '0.1em',
                            display: isMobile ? 'none' : 'inline',
                        }}>
                            SEOUL {time}
                        </span>
                        <a href="#portfolio" style={{
                            fontFamily: 'var(--font-mono)', fontSize: '0.65rem',
                            color: 'var(--bg-void)', background: 'var(--text-hero)',
                            padding: '0.5rem 1.2rem', borderRadius: '100px',
                            fontWeight: 600, letterSpacing: '0.06em',
                            transition: 'all 0.3s var(--ease-expo)',
                            cursor: 'pointer',
                        }}
                            onMouseEnter={e => {
                                e.currentTarget.style.background = 'var(--accent)';
                                e.currentTarget.style.transform = 'scale(1.05)';
                            }}
                            onMouseLeave={e => {
                                e.currentTarget.style.background = 'var(--text-hero)';
                                e.currentTarget.style.transform = 'scale(1)';
                            }}>
                            PORTFOLIO →
                        </a>
                    </div>
                </div>
            </motion.div>

            {/* Central hero text — on top of 3D */}
            <motion.div style={{ opacity: heroOpacity, scale: heroScale }}>
                <div style={{
                    position: 'relative', zIndex: 5,
                    padding: isMobile ? '0 1rem' : '0 3rem', maxWidth: '1400px', margin: '0 auto', width: '100%',
                }}>
                    <motion.div
                        initial={{ opacity: 0, y: 60 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <motion.h1 style={{
                            fontFamily: 'var(--font-kr)',
                            fontSize: 'clamp(3.5rem, 9vw, 8rem)',
                            fontWeight: 800, lineHeight: 0.95, letterSpacing: '-0.04em',
                            x: titleX,
                            y: titleY,
                        }}>
                            <span style={{ display: 'block', color: 'var(--text-hero)' }}>촬영부터</span>
                            <span style={{
                                display: 'block',
                                background: 'linear-gradient(135deg, var(--accent), #F5A87A)',
                                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                                backgroundClip: 'text',
                            }}>
                                개발까지.
                            </span>
                        </motion.h1>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6, duration: 1 }}
                        style={{
                            position: isMobile ? 'relative' : 'absolute',
                            right: isMobile ? 'auto' : '3rem',
                            bottom: isMobile ? 'auto' : '-6rem',
                            textAlign: isMobile ? 'left' : 'right', maxWidth: '380px',
                            marginTop: isMobile ? '1.5rem' : 0,
                        }}
                    >
                        <p style={{
                            fontSize: '1rem', lineHeight: 1.7,
                            color: 'var(--text-secondary)', fontWeight: 400,
                        }}>
                            팀이 아닙니다.<br />
                            촬영, 편집, 3D, 마케팅, 개발<br />
                            <span style={{ color: 'var(--text-hero)', fontWeight: 600 }}>한 사람</span>이 전부 가능합니다.
                        </p>
                    </motion.div>
                </div>
            </motion.div>

            {/* Bottom */}
            <div style={{
                position: 'absolute', bottom: isMobile ? '1.5rem' : '3rem', left: isMobile ? '1rem' : '3rem', right: isMobile ? '1rem' : '3rem',
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
                zIndex: 10,
            }}>
                <div style={{ display: 'flex', gap: isMobile ? '1rem' : '3rem', flexWrap: 'wrap' }}>
                    {['FILM', 'EDIT', '3D', 'DEV'].map((w, i) => (
                        <motion.span
                            key={w}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8 + i * 0.1, duration: 0.6 }}
                            style={{
                                fontFamily: 'var(--font-en)', fontSize: '0.7rem',
                                fontWeight: 600, letterSpacing: '0.2em',
                                color: 'var(--text-muted)',
                                borderTop: '1px solid var(--text-dim)',
                                paddingTop: '0.5rem', minWidth: '60px',
                            }}
                        >
                            {w}
                        </motion.span>
                    ))}
                </div>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1.5 }}
                    style={{ display: isMobile ? 'none' : 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}
                >
                    <span style={{
                        fontFamily: 'var(--font-mono)', fontSize: '0.55rem',
                        letterSpacing: '0.2em', color: 'var(--text-muted)',
                        writingMode: 'vertical-rl',
                    }}>SCROLL</span>
                    <div style={{
                        width: '1px', height: '40px',
                        background: 'linear-gradient(to bottom, var(--text-muted), transparent)',
                        animation: 'breathe 2.5s ease-in-out infinite',
                    }} />
                </motion.div>
            </div>
            <style>{`@keyframes breathe { 0%,100% { opacity:0.2;height:30px } 50% { opacity:0.8;height:50px } }`}</style>
        </section>
    );
}

/* ─── ROLLING TEXT STRIP ─── */
function RollingStrip() {
    const items = '촬영 · 편집 · 3D · 개발 · 드론 · 모션그래픽 · 유튜브 · 웹앱 · 자동화 · ';
    const repeated = items.repeat(4);

    return (
        <div style={{
            overflow: 'hidden', borderTop: '1px solid var(--border)',
            borderBottom: '1px solid var(--border)', padding: '1.2rem 0',
            background: 'var(--bg-deep)',
        }}>
            <motion.div
                animate={{ x: [0, -50 + '%'] }}
                transition={{ duration: 20, ease: 'linear', repeat: Infinity }}
                style={{
                    display: 'flex', whiteSpace: 'nowrap',
                    fontFamily: 'var(--font-en)', fontSize: '0.8rem',
                    fontWeight: 500, letterSpacing: '0.15em',
                    color: 'var(--text-muted)',
                }}
            >
                <span>{repeated}</span>
                <span>{repeated}</span>
            </motion.div>
        </div>
    );
}

/* ─── BENTO PREVIEW GRID — 카테고리별 포트폴리오 링크 ─── */
function BentoPreview() {
    const { isMobile } = useResponsive();

    const items = [
        { title: '촬영', en: 'CINEMATOGRAPHY', desc: '드론 · 멀티캠 · 현장 스케치', span: isMobile ? 'span 1' : 'span 1', h: '280px', accent: 'var(--tone-warm)', reelUrl: '#film' },
        { title: '편집', en: 'POST-PRODUCTION', desc: '영상편집 · 모션그래픽 · 디자인 · AI', span: isMobile ? 'span 1' : 'span 1', h: '280px', accent: 'var(--tone-cool)', reelUrl: '#edit' },
        { title: '3D', en: '3D VISUALIZATION', desc: '제품 렌더링 · 애니메이션 · 비주얼', span: isMobile ? 'span 1' : 'span 1', h: '280px', accent: 'var(--tone-vivid)', reelUrl: '#3d' },
        // Development & Full Portfolio: Full width on mobile
        { title: '개발', en: 'DEVELOPMENT', desc: '웹앱 · 자동화 · AI 통합', span: isMobile ? 'span 1' : 'span 2', h: '200px', accent: 'var(--tone-mint)', reelUrl: '#dev' },
        { title: '전체 보기', en: 'FULL PORTFOLIO', desc: '모든 작업물 한눈에', span: isMobile ? 'span 1' : 'span 1', h: '200px', accent: 'var(--accent)', reelUrl: '#portfolio' },
    ];

    return (
        <section id="portfolio-overview" style={{ padding: '5rem 2rem', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
                gap: '0.8rem',
            }}>
                {items.map((item, i) => (
                    <TiltCard key={item.en} item={item} index={i} isMobile={isMobile} />
                ))}
            </div>
        </section>
    );
}

function TiltCard({ item, index, isMobile }) {
    const [hov, setHov] = useState(false);

    return (
        <motion.a
            href={item.reelUrl}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ delay: index * 0.06, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={() => setHov(true)}
            onMouseLeave={() => setHov(false)}
            style={{
                gridColumn: item.span,
                height: isMobile ? 'auto' : item.h,
                minHeight: isMobile ? '220px' : item.h,
                padding: isMobile ? '1.5rem' : '2rem', borderRadius: '12px',
                background: 'var(--bg-card)',
                border: `1px solid ${hov ? 'var(--border-hover)' : 'var(--border)'}`,
                display: 'flex', flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative', overflow: 'hidden',
                transition: 'border-color 0.4s, box-shadow 0.4s, transform 0.3s var(--ease-expo)',
                cursor: 'pointer',
                transform: hov ? 'translateY(-4px)' : 'translateY(0)',
                boxShadow: hov ? `0 20px 60px ${item.accent}10` : 'none',
                wordBreak: 'keep-all',
            }}
        >
            <div style={{
                position: 'absolute', top: '-40px', right: '-40px',
                width: '160px', height: '160px',
                background: `radial-gradient(circle, ${item.accent}12, transparent 65%)`,
                filter: 'blur(30px)', pointerEvents: 'none',
            }} />

            {/* Top: category label */}
            <div style={{ position: 'relative' }}>
                <span style={{
                    fontFamily: 'var(--font-mono)', fontSize: '0.58rem',
                    color: item.accent, letterSpacing: '0.15em', opacity: 0.8,
                    display: 'block', marginBottom: '0.3rem',
                }}>{item.en}</span>
                <h3 style={{
                    fontFamily: 'var(--font-kr)', fontSize: '1.6rem',
                    fontWeight: 800, lineHeight: 1.2,
                }}>{item.title}</h3>
            </div>

            {/* Bottom: desc + reel link */}
            <div style={{ position: 'relative' }}>
                <p style={{
                    fontSize: '0.82rem', color: 'var(--text-secondary)',
                    marginBottom: '0.8rem', lineHeight: 1.5,
                }}>{item.desc}</p>
                <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    fontFamily: 'var(--font-mono)', fontSize: '0.62rem',
                    color: hov ? item.accent : 'var(--text-muted)',
                    letterSpacing: '0.08em',
                    transition: 'color 0.3s, transform 0.3s',
                    transform: hov ? 'translateX(4px)' : 'translateX(0)',
                }}>
                    포트폴리오 보기 →
                </span>
            </div>
        </motion.a>
    );
}

/* ─── MINIMAL FOOTER ─── */
function MinimalFooter() {
    return (
        <footer style={{
            padding: '3rem',
            borderTop: '1px solid var(--border)',
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', flexWrap: 'wrap', gap: '1rem',
            cursor: 'default',
        }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
                © 2026 NOTOOW
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
                SEOUL, KR
            </span>
        </footer>
    );
}
