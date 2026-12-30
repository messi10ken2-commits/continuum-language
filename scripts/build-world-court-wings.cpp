// Offline C++17 packing pass: set back service wings behind streets and between
// host courtyards. Inputs come exclusively from our authored street graphs.
// Rebuild with: node scripts/build-world-court-wings.mjs
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <limits>
#include <vector>

constexpr double pi = 3.14159265358979323846;
struct Lot {
  double x,z,w,d,t,c,s,hx,hz;
  Lot(double x,double z,double w,double d,double t)
    :x(x),z(z),w(w),d(d),t(t),c(std::cos(t)),s(std::sin(t)),
     hx((std::abs(c)*w+std::abs(s)*d)/2),hz((std::abs(s)*w+std::abs(c)*d)/2) {}
  bool overlaps(const Lot &b,double pad) const {
    double dx=b.x-x,dz=b.z-z;
    if(std::abs(dx)>hx+b.hx+1.42*pad||std::abs(dz)>hz+b.hz+1.42*pad)return false;
    double dot=std::abs(c*b.c+s*b.s),cross=std::abs(s*b.c-c*b.s);
    return std::abs(dx*c-dz*s)<(w+b.w*dot+b.d*cross)*.5+pad &&
      std::abs(dx*s+dz*c)<(d+b.d*dot+b.w*cross)*.5+pad &&
      std::abs(dx*b.c-dz*b.s)<(b.w+w*dot+d*cross)*.5+pad &&
      std::abs(dx*b.s+dz*b.c)<(b.d+d*dot+w*cross)*.5+pad;
  }
};
std::vector<Lot> readLots(){
  int n;std::cin>>n;
  std::vector<Lot> list;
  while(n--){double x,z,w,d,t;std::cin>>x>>z>>w>>d>>t;list.emplace_back(x,z,w,d,t);}
  return list;
}
bool blocked(const std::vector<Lot>& list,const Lot& l,double pad){
  for(const auto& b:list)if(l.overlaps(b,pad))return true;
  return false;
}
struct Candidate{Lot l;int segment,side;double score;};
int main(){
  unsigned seed;double nominalWidth,nominalDepth,limit;int count;
  if(!(std::cin>>seed>>nominalWidth>>nominalDepth>>limit>>count))return 2;
  auto rand01=[&seed](){seed=seed*1664525u+1013904223u;return seed/4294967296.;};
  auto lanes=readLots(),caps=readLots(),reserved=readLots(),buildings=readLots();
  std::vector<Candidate> slots;
  for(int i=0;i<34000;i++){
    // Quantise position and dimensions *before* clearance checks.
    double x=std::round((rand01()*168-84)*10)*.1;
    double z=std::round((37+rand01()*167)*10)*.1;
    double dist=std::numeric_limits<double>::infinity();
    int nearest=-1,side=1;
    for(size_t j=0;j<lanes.size();j++){
      const auto& s=lanes[j];
      const double nx=(x-s.x)*s.c-(z-s.z)*s.s;
      const double tail=std::max(0.,std::abs((x-s.x)*s.s+(z-s.z)*s.c)-s.d*.5);
      const double d=std::sqrt(nx*nx+tail*tail)-s.w*.5;
      if(d<dist){dist=d;side=nx>0?1:-1;nearest=int(j);}
    }
    if(dist<4.36||dist>42||nearest<0)continue;
    // A balanced selection of slim returns and broad recesses; keep the
    // lane facing edge parallel to the actual local street, never a grid.
    const double t=lanes[nearest].t-side*pi*.5;
    double w=nominalWidth*(.60+.82*rand01()),d=nominalDepth*(.55+.70*rand01());
    for(int step=0;step<6;step++){
      Lot l(x,z,std::round(std::max(3.65,w)*10)*.1,std::round(std::max(3.50,d)*10)*.1,t);
      if(std::abs(x)+l.hx<86.67&&z-l.hz>34.65&&z+l.hz<206.58&&
         !blocked(lanes,l,2.63)&&!blocked(caps,l,2.63)&&
         !blocked(reserved,l,1.40)&&!blocked(buildings,l,1.34)){
        slots.push_back({l,nearest,side,l.w*l.d*(.82+rand01()*.25)*(dist<15?1.3:1.)});break;
      }
      if(step==1||step==3)w*=.57;
      else if(step==2)d*=.5;
      else {w*=.81;d*=.81;}
    }
  }
  std::stable_sort(slots.begin(),slots.end(),[](const Candidate& a,const Candidate& b){return a.score>b.score;});
  double filled=0;
  for(const auto& slot:slots) {
    const Lot &a=slot.l;
    if(filled>=limit||count<=0)break;
    if(blocked(buildings,a,1.34))continue;
    buildings.push_back(a);filled+=a.w*a.d;--count;
    std::cout<<a.x<<' '<<a.z<<' '<<a.w<<' '<<a.d<<' '<<slot.segment<<' '<<slot.side<<'\n';
  }
}
