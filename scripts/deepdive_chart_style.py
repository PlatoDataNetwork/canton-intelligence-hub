"""Site-branded matplotlib style for deep-dive charts: near-black, lime #e6ff6a, Inter, canton.w3ai.io mark."""
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from cycler import cycler
for f in ("Inter-Regular.ttf","Inter-SemiBold.ttf"): fm.fontManager.addfont(f"scripts/fonts/{f}")
BG="#0a0a0a"; LIME="#e6ff6a"; FG="#f2f2f2"; MUT="#8a8a8a"; GRID="#262626"; RED="#ff6b6b"
plt.rcParams.update({"font.family":"Inter","font.size":9,"figure.facecolor":BG,"axes.facecolor":BG,"savefig.facecolor":BG,
 "axes.edgecolor":GRID,"axes.labelcolor":MUT,"xtick.color":MUT,"ytick.color":MUT,"text.color":FG,"axes.titlecolor":FG,
 "axes.spines.top":False,"axes.spines.right":False,"axes.grid":True,"axes.grid.axis":"y","grid.color":GRID,"grid.linewidth":.6,
 "axes.titleweight":"semibold","axes.titlesize":11,"legend.labelcolor":MUT,"axes.axisbelow":True,
 "axes.prop_cycle":cycler(color=["#7dd3fc","#c4b5fd","#fca5a5","#a3a3a3",LIME])})
_save=plt.Figure.savefig
def _branded(self,*a,**k):
  self.text(.995,.01,"canton.w3ai.io",ha="right",va="bottom",fontsize=7,color=MUT); return _save(self,*a,**k)
plt.Figure.savefig=_branded
