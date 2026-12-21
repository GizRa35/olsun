# Odak modu ve video için telifsiz, kodla üretilen 62 sn'lik rahatlatıcı müzikler
import numpy as np, subprocess, os
from scipy.signal import fftconvolve, butter, sosfilt
SR=44100; D=62; N=SR*D; rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
def reverb(x,sec,mix):
    n=int(SR*sec); t=np.arange(n)/SR; out=[]
    for c in range(2):
        ir=rng.standard_normal(n)*np.exp(-t*5.2/sec); ir=sosfilt(butter(2,3800,fs=SR,output='sos'),ir); ir/=np.sqrt((ir**2).sum())
        w=fftconvolve(x[c],ir)[:N]; out.append((1-mix)*x[c]+mix*w)
    return np.array(out)
def pad(m,dur,bright):
    t=np.arange(int(dur*SR))/SR; s=np.zeros((2,len(t)))
    for det,pan in((-.05,.25),(0,.5),(.05,.75)):
        v=sum(np.sin(2*np.pi*f(m+det)*k*t+rng.random()*6)*bright**(k-1)/k for k in range(1,6))
        s[0]+=v*(1-pan); s[1]+=v*pan
    a=np.minimum(1,t/2.2)*np.minimum(1,(dur-t)/2.8); return s*a
def pluck(m,dur,soft):
    t=np.arange(int(dur*SR))/SR
    return (np.sin(2*np.pi*f(m)*t)+.35*np.sin(2*np.pi*2*f(m)*t)*np.exp(-t*3)+.12*np.sin(2*np.pi*3.01*f(m)*t)*np.exp(-t*6))*np.exp(-t*soft)*np.minimum(1,t/.006)
def add(b,s,at,g,pan=.5):
    i=int(at*SR); 
    if i>=N:return
    if s.ndim==1: s=np.array([s*(1-pan),s*pan])*1.4
    n=min(s.shape[1],N-i); b[:,i:i+n]+=s[:,:n]*g
def make(name,chords,step,scale,bright,pg,lead,soft,waves):
    b=np.zeros((2,N)); L=np.zeros((2,N)); at=0;k=0
    while at<D:
        for m in chords[k%len(chords)]: add(b,pad(m,step+2.6,bright),at,pg)
        ch=chords[k%len(chords)]
        beats=np.arange(0,step,lead)
        for j,bt in enumerate(beats):
            if rng.random()<.78:
                m=ch[(j*2+k)%len(ch)]+12*(1+(j%3==2)); add(L,pluck(m,3.5,soft),at+bt+rng.random()*.02,.11+.05*rng.random(),.3+.4*rng.random())
        at+=step;k+=1
    x=reverb(b,2.4,.35)+reverb(L,3.2,.5)
    if waves:
        t=np.arange(N)/SR
        for c in range(2):
            z=sosfilt(butter(2,[180,1500],btype='band',fs=SR,output='sos'),rng.standard_normal(N)); x[c]+=z*(.5+.5*np.sin(2*np.pi*t/8.5+c*.5-1.5))**2*waves
    x=x/np.abs(x).max()*.75
    t=np.arange(N)/SR; x*=np.minimum(1,t/2)*np.minimum(1,(D-t)/4)
    raw=(np.clip(x,-1,1).T*32767).astype('<i2').tobytes()
    out=f'assets/music/{name}.m4a'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','aac','-b:a','112k','-movflags','+faststart',out],input=raw,check=True); print(out,os.path.getsize(out)//1024,'KB')
make('sabah',[[48,55,64,67,71],[45,52,60,64,71],[41,53,57,64,67],[43,50,59,62,69]],7.5,0,.32,.05,.625,1.4,0)
make('deniz',[[50,57,62,66,69],[47,54,62,66,69],[43,55,59,62,66],[45,52,61,64,69]],8.5,0,.22,.05,1.0625,1.0,.07)
make('gece',[[45,52,57,60,64],[41,48,57,60,65],[48,55,60,64,67],[43,50,55,59,62]],9.0,0,.18,.055,1.5,.8,0)
